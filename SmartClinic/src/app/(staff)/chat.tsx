import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useRef, useEffect, useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
  Easing,
  RefreshControl,
  Image,
} from 'react-native';

const BALMOND_AVATAR = require('../../../assets/ChatbotAvatar/balmondbot.png');
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { useStaffChat } from '@/context/StaffChatContext';
import type { ChatMessage } from '@/services/chatService';

// Staff brand colour — distinct from patient (primary) and doctor (primaryDark)
const STAFF_COLOR = AppColors.primary;        // Figma navy
const STAFF_COLOR_DARK = AppColors.primaryDark; // Figma deeper navy
const STAFF_TINT_BG = AppColors.surface;       // Subtle lavender surface
const STAFF_TINT_BORDER = AppColors.border;    // Light border

// ─── Typing Indicator ─────────────────────────────────────────────────────────
function TypingIndicator() {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  const animateDot = (dot: Animated.Value, delay: number) =>
    Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(dot, { toValue: -6, duration: 300, easing: Easing.ease, useNativeDriver: true }),
        Animated.timing(dot, { toValue: 0, duration: 300, easing: Easing.ease, useNativeDriver: true }),
        Animated.delay(600),
      ])
    );

  useEffect(() => {
    const a1 = animateDot(dot1, 0);
    const a2 = animateDot(dot2, 150);
    const a3 = animateDot(dot3, 300);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, []);

  return (
    <View style={styles.typingBubble}>
      <View style={styles.botAvatar}>
        <Image source={BALMOND_AVATAR} style={styles.avatarImg} resizeMode="cover" />
      </View>
      <View style={styles.typingDots}>
        {[dot1, dot2, dot3].map((dot, i) => (
          <Animated.View key={i} style={[styles.dot, { transform: [{ translateY: dot }] }]} />
        ))}
      </View>
    </View>
  );
}

// ─── Message Bubble ───────────────────────────────────────────────────────────
function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';
  const timeStr = message.timestamp instanceof Date
    ? message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (isUser) {
    return (
      <View style={styles.userRow}>
        <View style={styles.userBubble}>
          <Text style={styles.userText}>{message.content}</Text>
          <Text style={styles.userTime}>{timeStr}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.botRow}>
      <View style={styles.botAvatar}>
        <Image source={BALMOND_AVATAR} style={styles.avatarImg} resizeMode="cover" />
      </View>
      <View style={styles.botBubble}>
        <Text style={styles.botText}>{message.content}</Text>
        <Text style={styles.botTime}>{timeStr}</Text>
      </View>
    </View>
  );
}

// ─── Quick Reply Chip ─────────────────────────────────────────────────────────
function QuickReply({ label, icon, onPress }: { label: string; icon: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.quickChip} onPress={onPress} activeOpacity={0.7}>
      <MaterialCommunityIcons name={icon as any} size={14} color={STAFF_COLOR_DARK} />
      <Text style={styles.quickChipText}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Main Staff Chat Screen ───────────────────────────────────────────────────
export default function StaffChatScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { messages, isLoading, showQuickReplies, sendMessage, resetChat, initGreeting } = useStaffChat();

  const staffName = user?.username || 'Staff';

  const [input, setInput] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const isAtBottom = useRef(true);
  const justSent = useRef(false);

  const QUICK_REPLIES = [
    { label: "Today's Appointments", icon: 'calendar-outline' },
    { label: 'Book Appointment', icon: 'plus-circle-outline' },
    { label: 'Patient List', icon: 'account-group-outline' },
    { label: 'Billing Summary', icon: 'credit-card-outline' },
    { label: 'Generate Report', icon: 'chart-bar' },
    { label: 'Pending Payments', icon: 'alert-circle-outline' },
  ];

  useEffect(() => {
    initGreeting(staffName);
  }, [staffName, initGreeting]);

  const scrollToBottom = useCallback((animated = true) => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated }), 100);
  }, []);

  useEffect(() => {
    if (justSent.current || isAtBottom.current) {
      scrollToBottom(true);
      justSent.current = false;
    }
  }, [messages, isLoading]);

  const handleSend = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    justSent.current = true;
    await sendMessage(trimmed);
  }, [isLoading, sendMessage]);

  const handleScroll = useCallback((event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const distanceFromBottom = contentSize.height - layoutMeasurement.height - contentOffset.y;
    isAtBottom.current = distanceFromBottom < 60;
  }, []);

  const onPullToRefresh = useCallback(async () => {
    setRefreshing(true);
    resetChat(staffName);
    setTimeout(() => setRefreshing(false), 600);
  }, [staffName, resetChat]);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>

      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerCenter}>
          <View style={styles.headerAvatar}>
            <Image source={BALMOND_AVATAR} style={styles.avatarImg} resizeMode="cover" />
          </View>
          <Text style={styles.headerName}>Balmond</Text>
          <View style={styles.onlineRow}>
            <View style={styles.onlineDot} />
            <Text style={styles.onlineText}>Clinic Operations AI</Text>
          </View>
        </View>
      </View>

      {/* ── Info Banner ── */}
      <View style={styles.infoBanner}>
        <MaterialCommunityIcons name="information-outline" size={14} color={STAFF_COLOR_DARK} />
        <Text style={styles.infoBannerText}>
          I can manage appointments, patients, billing, and generate reports.
        </Text>
      </View>

      {/* ── Messages ── */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messageList}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={100}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onPullToRefresh}
            tintColor={AppColors.white}
            colors={[STAFF_COLOR]}
            title="Pull to reset chat"
            titleColor="rgba(255,255,255,0.7)"
          />
        }
        renderItem={({ item }) => <MessageBubble message={item} />}
        ListFooterComponent={isLoading ? <TypingIndicator /> : null}
      />

      {/* ── Quick Replies ── */}
      {showQuickReplies && (
        <View style={styles.quickReplies}>
          <Text style={styles.quickRepliesLabel}>Quick actions</Text>
          <View style={styles.quickRepliesRow}>
            {QUICK_REPLIES.map((qr) => (
              <QuickReply
                key={qr.label}
                label={qr.label}
                icon={qr.icon}
                onPress={() => handleSend(qr.label)}
              />
            ))}
          </View>
        </View>
      )}

      {/* ── Input Bar ── */}
      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Ask Balmond..."
          placeholderTextColor={AppColors.textLight}
          multiline
          maxLength={800}
          returnKeyType="send"
          blurOnSubmit
          onSubmitEditing={() => handleSend(input)}
        />
        <TouchableOpacity
          style={[styles.sendBtn, (!input.trim() || isLoading) && styles.sendBtnDisabled]}
          onPress={() => handleSend(input)}
          disabled={!input.trim() || isLoading}
          activeOpacity={0.8}>
          {isLoading ? (
            <ActivityIndicator size="small" color={AppColors.white} />
          ) : (
            <MaterialCommunityIcons name="send" size={18} color={AppColors.primaryDark} />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: STAFF_TINT_BG, // Very light green tint
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: STAFF_COLOR_DARK,
    shadowColor: AppColors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  headerCenter: {
    alignItems: 'center',
    gap: 6,
  },
  headerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  headerName: {
    fontSize: 16,
    fontWeight: '700',
    color: AppColors.white,
  },
  onlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: AppColors.success,
  },
  onlineText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '600',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: STAFF_TINT_BG, // Very light green
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 11,
    color: STAFF_COLOR_DARK,
    lineHeight: 16,
  },
  messageList: {
    padding: 16,
    paddingBottom: 8,
  },
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  userBubble: {
    backgroundColor: STAFF_COLOR_DARK,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: '78%',
  },
  userText: {
    fontSize: 15,
    color: AppColors.white,
    lineHeight: 21,
  },
  userTime: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
    textAlign: 'right',
  },
  botRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 8,
    gap: 8,
  },
  botAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
  },
  botBubble: {
    backgroundColor: AppColors.white,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: '78%',
    borderWidth: 1,
    borderColor: AppColors.border,
    shadowColor: AppColors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  botText: {
    fontSize: 15,
    color: AppColors.text,
    lineHeight: 22,
  },
  botTime: {
    fontSize: 11,
    color: AppColors.textLight,
    marginTop: 4,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginBottom: 8,
  },
  typingDots: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.white,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 5,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: STAFF_COLOR,
  },
  quickReplies: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    paddingTop: 4,
  },
  quickRepliesLabel: {
    fontSize: 12,
    color: AppColors.textSecondary,
    marginBottom: 8,
    fontWeight: '500',
  },
  quickRepliesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  quickChipText: {
    fontSize: 13,
    color: STAFF_COLOR_DARK,
    fontWeight: '700',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: AppColors.white,
    borderTopWidth: 1,
    borderTopColor: STAFF_TINT_BORDER,
    gap: 10,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    backgroundColor: STAFF_TINT_BG,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: AppColors.text,
    borderWidth: 1,
    borderColor: STAFF_TINT_BORDER,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: AppColors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: AppColors.borderDark,
  },
});
