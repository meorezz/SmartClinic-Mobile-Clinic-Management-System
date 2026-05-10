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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { useChat } from '@/context/PatientChatContext';
import type { ChatMessage } from '@/services/chatService';

// ─── Typing Indicator ────────────────────────────────────────────────────────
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
      <View style={styles.botAvatarSmall}>
        <MaterialCommunityIcons name="medical-bag" size={12} color={AppColors.white} />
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
      <View style={styles.botAvatarSmall}>
        <MaterialCommunityIcons name="medical-bag" size={12} color={AppColors.white} />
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
      <MaterialCommunityIcons name={icon as any} size={14} color={AppColors.primary} />
      <Text style={styles.quickChipText}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Main Chat Screen ─────────────────────────────────────────────────────────
export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { messages, isLoading, showQuickReplies, sendMessage, resetChat, initGreeting } = useChat();

  const patientName = user?.patient?.full_name?.split(' ')[0] || user?.username || 'there';
  const [input, setInput] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const isAtBottom = useRef(true);   // tracks if user is near the bottom
  const justSent = useRef(false);    // true right after user sends a message

  const QUICK_REPLIES = [
    { label: 'My Appointments', icon: 'calendar-outline' },
    { label: 'My Prescriptions', icon: 'medical-bag' },
    { label: 'Billing Info', icon: 'credit-card-outline' },
    { label: 'Health Tips', icon: 'heart-outline' },
  ];

  // Initialise greeting only once — subsequent tab visits keep history
  useEffect(() => {
    initGreeting(patientName);
  }, [patientName, initGreeting]);

  const scrollToBottom = useCallback((animated = true) => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated }), 100);
  }, []);

  // Only auto-scroll when user just sent a message OR was already at the bottom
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
    resetChat(patientName);
    setTimeout(() => setRefreshing(false), 600);
  }, [patientName, resetChat]);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>

      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerCenter}>
          <View style={styles.headerAvatar}>
            <MaterialCommunityIcons name="medical-bag" size={24} color={AppColors.white} />
          </View>
          <Text style={styles.headerName}>Reyna</Text>
          <View style={styles.onlineRow}>
            <View style={styles.onlineDot} />
            <Text style={styles.onlineText}>Online · SmartClinic Assistant</Text>
          </View>
        </View>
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
            colors={[AppColors.primary]}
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
          <Text style={styles.quickRepliesLabel}>Quick questions</Text>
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
          placeholder="Ask Reyna anything..."
          placeholderTextColor={AppColors.textLight}
          multiline
          maxLength={500}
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
    backgroundColor: AppColors.background,
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: AppColors.primary,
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
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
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
  clearBtn: {
    padding: 6,
  },
  messageList: {
    padding: 16,
    gap: 12,
    paddingBottom: 8,
  },
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  userBubble: {
    backgroundColor: AppColors.primary,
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
    color: 'rgba(255,255,255,0.65)',
    marginTop: 4,
    textAlign: 'right',
  },
  botRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 8,
    gap: 8,
  },
  botAvatarSmall: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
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
    backgroundColor: AppColors.primary,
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
    color: AppColors.primary,
    fontWeight: '700',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: AppColors.white,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
    gap: 10,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    backgroundColor: AppColors.surface,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: AppColors.text,
    borderWidth: 1,
    borderColor: AppColors.border,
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
