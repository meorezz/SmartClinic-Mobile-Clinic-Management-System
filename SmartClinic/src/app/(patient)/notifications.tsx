import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useNotifications } from '@/context/NotificationContext';
import type { Notification, NotificationType } from '@/types';

function timeAgo(isoString: string): string {
  const now = new Date();
  const date = new Date(isoString);
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function notifIcon(type: NotificationType): { name: keyof typeof MaterialCommunityIcons.glyphMap; bg: string; color: string } {
  switch (type) {
    case 'appointment':    return { name: 'calendar',              bg: '#E6E3FA', color: '#1E0E62' };
    case 'billing':        return { name: 'credit-card-outline',   bg: '#FFF4DC', color: '#C7891A' };
    case 'prescription':   return { name: 'medical-bag',           bg: '#FFE5E5', color: '#E53935' };
    case 'medical_record': return { name: 'file-document-outline', bg: '#DFF6E8', color: '#06A357' };
    default:               return { name: 'bell-outline',          bg: '#E0F0FF', color: '#1E6FFF' };
  }
}

export default function PatientNotifications() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { notifications, unreadCount, loading, fetchNotifications, markRead, markAllRead, clearAll } =
    useNotifications();

  useFocusEffect(
    useCallback(() => {
      fetchNotifications();
    }, [fetchNotifications])
  );

  const handlePress = async (notif: Notification) => {
    if (!notif.is_read) {
      await markRead(notif.notification_id);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={AppColors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>
        <View style={styles.headerActions}>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={markAllRead}>
              <Text style={styles.markAllText}>Mark all read</Text>
            </TouchableOpacity>
          )}
          {notifications.length > 0 && (
            <TouchableOpacity onPress={clearAll}>
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={AppColors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={fetchNotifications}
              tintColor={AppColors.primary}
            />
          }>
          {notifications.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBg}>
                <MaterialCommunityIcons name="bell-off-outline" size={36} color={AppColors.textLight} />
              </View>
              <Text style={styles.emptyTitle}>No notifications yet</Text>
              <Text style={styles.emptySubtext}>
                You'll be notified about appointments, billing, prescriptions, and more.
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {notifications.map((notif) => {
                const icon = notifIcon(notif.type);
                return (
                  <TouchableOpacity
                    key={notif.notification_id}
                    style={[styles.card, !notif.is_read && styles.cardUnread]}
                    onPress={() => handlePress(notif)}
                    activeOpacity={0.75}>
                    <View style={[styles.iconBg, { backgroundColor: icon.bg }]}>
                      <MaterialCommunityIcons name={icon.name} size={20} color={icon.color} />
                    </View>
                    <View style={styles.cardBody}>
                      <View style={styles.cardRow}>
                        <Text style={[styles.cardTitle, !notif.is_read && styles.cardTitleUnread]} numberOfLines={1}>
                          {notif.title}
                        </Text>
                        {!notif.is_read && <View style={styles.dot} />}
                      </View>
                      <Text style={styles.cardMessage} numberOfLines={3}>
                        {notif.message}
                      </Text>
                      <Text style={styles.cardTime}>{timeAgo(notif.created_at)}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: AppColors.white,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: AppColors.surface,
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: AppColors.text },
  headerBadge: {
    backgroundColor: AppColors.primary,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  headerBadgeText: { fontSize: 11, fontWeight: '700', color: '#fff' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 80, justifyContent: 'flex-end' },
  markAllText: { fontSize: 12, fontWeight: '700', color: AppColors.primary },
  clearText: { fontSize: 12, fontWeight: '700', color: '#E53935' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyContainer: {
    marginTop: 80,
    alignItems: 'center',
    paddingHorizontal: 40,
    gap: 12,
  },
  emptyIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: AppColors.text },
  emptySubtext: {
    fontSize: 13,
    color: AppColors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  list: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  card: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardUnread: {
    backgroundColor: '#F0EFFE',
    borderColor: '#C9C3F8',
  },
  iconBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardBody: { flex: 1, gap: 4 },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
    flex: 1,
  },
  cardTitleUnread: { fontWeight: '800' },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: AppColors.primary,
    marginLeft: 6,
    flexShrink: 0,
  },
  cardMessage: {
    fontSize: 13,
    color: AppColors.textSecondary,
    lineHeight: 18,
  },
  cardTime: {
    fontSize: 11,
    color: AppColors.textLight,
    fontWeight: '500',
    marginTop: 2,
  },
});
