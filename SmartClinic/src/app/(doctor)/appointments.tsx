import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { StatusBadge } from '@/components/StatusBadge';
import * as api from '@/services/api';
import type { Appointment } from '@/types';

type TabKey = 'today' | 'upcoming' | 'past';

function formatDisplayDate(dateStr: string): string {
  try {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-MY', { weekday: 'short', month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function DoctorAppointments() {
  const insets = useSafeAreaInsets();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<TabKey>('today');
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const data = await api.getAppointments();
      setAppointments(data);
    } catch {
      // ignore
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const todayAppts = appointments.filter(
    (a) => a.appointment_date === todayStr && (a.status === 'Pending' || a.status === 'Confirmed')
  );
  const upcomingAppts = appointments.filter(
    (a) => a.appointment_date > todayStr && (a.status === 'Pending' || a.status === 'Confirmed')
  );
  const pastAppts = appointments.filter(
    (a) => a.status === 'Completed' || a.status === 'Cancelled'
  );

  const displayed = tab === 'today' ? todayAppts : tab === 'upcoming' ? upcomingAppts : pastAppts;

  const handleConfirm = async (apt: Appointment) => {
    Alert.alert(
      'Confirm Appointment',
      `Confirm appointment with ${apt.patient?.full_name || apt.patient_name || 'Patient'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setActionLoading(apt.appointment_id);
            try {
              await api.updateAppointment(apt.appointment_id, { status: 'Confirmed' } as any);
              loadData();
            } catch (err: any) {
              Alert.alert('Error', err.message);
            } finally {
              setActionLoading(null);
            }
          },
        },
      ]
    );
  };

  const handleComplete = async (apt: Appointment) => {
    Alert.alert(
      'Complete Appointment',
      `Mark this appointment as completed?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete',
          onPress: async () => {
            setActionLoading(apt.appointment_id);
            try {
              await api.updateAppointment(apt.appointment_id, { status: 'Completed' } as any);
              loadData();
            } catch (err: any) {
              Alert.alert('Error', err.message);
            } finally {
              setActionLoading(null);
            }
          },
        },
      ]
    );
  };

  const handleCancelAppt = async (apt: Appointment) => {
    Alert.alert('Cancel Appointment', 'Are you sure you want to cancel this appointment?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(apt.appointment_id);
          try {
            await api.cancelAppointment(apt.appointment_id);
            loadData();
          } catch (err: any) {
            Alert.alert('Error', err.message);
          } finally {
            setActionLoading(null);
          }
        },
      },
    ]);
  };

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: 'today', label: 'Today', count: todayAppts.length },
    { key: 'upcoming', label: 'Upcoming', count: upcomingAppts.length },
    { key: 'past', label: 'Past', count: pastAppts.length },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Appointments</Text>
        <Text style={styles.headerSub}>Manage your patient appointments</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabsRow}>
        {tabs.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tab, tab === t.key && styles.tabActive]}
            onPress={() => setTab(t.key)}>
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>
              {t.label} ({t.count})
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />
        }>
        {displayed.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="calendar-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyTitle}>
              {tab === 'today'
                ? 'No appointments today'
                : tab === 'upcoming'
                ? 'No upcoming appointments'
                : 'No past appointments'}
            </Text>
          </View>
        ) : (
          displayed.map((apt) => {
            const isLoading = actionLoading === apt.appointment_id;
            return (
              <View key={apt.appointment_id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardIconBg}>
                    <MaterialCommunityIcons name="account" size={20} color={AppColors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardPatient}>
                      {apt.patient?.full_name || apt.patient_name || 'Patient'}
                    </Text>
                    <View style={styles.cardTimeRow}>
                      <MaterialCommunityIcons name="calendar-outline" size={14} color={AppColors.textSecondary} />
                      <Text style={styles.cardTime}>
                        {formatDisplayDate(apt.appointment_date)} at {apt.appointment_time}
                      </Text>
                    </View>
                  </View>
                  <StatusBadge status={apt.status} />
                </View>

                {apt.reason && (
                  <View style={styles.reasonRow}>
                    <MaterialCommunityIcons name="chat-outline" size={14} color={AppColors.textLight} />
                    <Text style={styles.reasonText}>{apt.reason}</Text>
                  </View>
                )}

                {/* Action buttons */}
                {(apt.status === 'Pending' || apt.status === 'Confirmed') && (
                  <View style={styles.actionRow}>
                    {apt.status === 'Pending' && (
                      <TouchableOpacity
                        style={styles.confirmActionBtn}
                        onPress={() => handleConfirm(apt)}
                        disabled={isLoading}>
                        {isLoading ? (
                          <ActivityIndicator size="small" color={AppColors.confirmed} />
                        ) : (
                          <>
                            <MaterialCommunityIcons name="check-circle-outline" size={16} color={AppColors.confirmed} />
                            <Text style={styles.confirmActionText}>Confirm</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}
                    {apt.status === 'Confirmed' && (
                      <TouchableOpacity
                        style={styles.completeActionBtn}
                        onPress={() => handleComplete(apt)}
                        disabled={isLoading}>
                        {isLoading ? (
                          <ActivityIndicator size="small" color={AppColors.white} />
                        ) : (
                          <>
                            <MaterialCommunityIcons name="check-all" size={16} color={AppColors.white} />
                            <Text style={styles.completeActionText}>Complete</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={styles.cancelActionBtn}
                      onPress={() => handleCancelAppt(apt)}
                      disabled={isLoading}>
                      <MaterialCommunityIcons name="close-circle-outline" size={16} color={AppColors.error} />
                      <Text style={styles.cancelActionText}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: AppColors.background,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: AppColors.text, letterSpacing: -0.3 },
  headerSub: { fontSize: 13, color: AppColors.textSecondary, marginTop: 4, fontWeight: '500' },

  // Tabs
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: AppColors.background,
    gap: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  tabActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  tabText: { fontSize: 13, fontWeight: '700', color: AppColors.textSecondary },
  tabTextActive: { color: AppColors.white },

  // Empty state
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyTitle: { fontSize: 15, color: AppColors.textSecondary },

  // Cards
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardIconBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardPatient: { fontSize: 15, fontWeight: '700', color: AppColors.text },
  cardTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  cardTime: { fontSize: 13, color: AppColors.textSecondary },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 10,
    paddingLeft: 54,
  },
  reasonText: {
    fontSize: 13,
    color: AppColors.textSecondary,
    fontStyle: 'italic',
    flex: 1,
  },

  // Action buttons
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  confirmActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: AppColors.confirmed,
    backgroundColor: '#F0FDF4',
  },
  confirmActionText: { color: AppColors.confirmed, fontSize: 14, fontWeight: '600' },
  completeActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: AppColors.primary,
  },
  completeActionText: { color: AppColors.white, fontSize: 14, fontWeight: '600' },
  cancelActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: AppColors.error,
  },
  cancelActionText: { color: AppColors.error, fontSize: 14, fontWeight: '600' },
});
