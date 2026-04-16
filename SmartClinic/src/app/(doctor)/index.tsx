import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import * as api from '@/services/api';
import type { Appointment } from '@/types';

function formatDisplayDate(dateStr: string): string {
  try {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-MY', { weekday: 'short', month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function DoctorDashboard() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const doctorName = user?.doctor?.full_name || user?.username || 'Doctor';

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
  const todayAppointments = appointments.filter((a) => a.appointment_date === todayStr);
  const pendingCount = appointments.filter((a) => a.status === 'Pending').length;
  const confirmedCount = appointments.filter((a) => a.status === 'Confirmed').length;
  const completedCount = appointments.filter((a) => a.status === 'Completed').length;

  // Next 5 upcoming appointments (today + future, pending/confirmed only)
  const upcomingAppointments = appointments
    .filter(
      (a) =>
        (a.status === 'Pending' || a.status === 'Confirmed') &&
        a.appointment_date >= todayStr
    )
    .sort((a, b) => {
      const dateCompare = a.appointment_date.localeCompare(b.appointment_date);
      return dateCompare !== 0 ? dateCompare : a.appointment_time.localeCompare(b.appointment_time);
    })
    .slice(0, 5);

  // Unique patient count
  const uniquePatients = new Set(appointments.map((a) => a.patient_id)).size;

  const quickActions = [
    {
      icon: 'calendar-outline' as const,
      label: 'My\nAppointments',
      route: '/(doctor)/appointments',
      color: AppColors.primary,
    },
    {
      icon: 'clipboard-outline' as const,
      label: 'Start\nConsultation',
      route: '/(doctor)/consultation',
      color: AppColors.secondary,
    },
    {
      icon: 'people-outline' as const,
      label: 'Patient\nRecords',
      route: '/(doctor)/patients',
      color: AppColors.confirmed,
    },
    {
      icon: 'medkit-outline' as const,
      label: 'Write\nPrescription',
      route: '/(doctor)/prescriptions',
      color: AppColors.pending,
    },
  ];

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />
      }>
      {/* Greeting */}
      <View style={styles.greeting}>
        <View>
          <Text style={styles.greetHello}>Good Day,</Text>
          <Text style={styles.greetName}>Dr. {doctorName}</Text>
          <Text style={styles.greetSubtext}>
            {user?.doctor?.specialization || 'General Practice'}
          </Text>
        </View>
        <View style={styles.avatarCircle}>
          <Ionicons name="medkit" size={24} color={AppColors.primary} />
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { borderLeftColor: AppColors.primary }]}>
          <Text style={styles.statNumber}>{todayAppointments.length}</Text>
          <Text style={styles.statLabel}>Today</Text>
        </View>
        <View style={[styles.statCard, { borderLeftColor: AppColors.pending }]}>
          <Text style={styles.statNumber}>{pendingCount}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <View style={[styles.statCard, { borderLeftColor: AppColors.confirmed }]}>
          <Text style={styles.statNumber}>{confirmedCount}</Text>
          <Text style={styles.statLabel}>Confirmed</Text>
        </View>
        <View style={[styles.statCard, { borderLeftColor: AppColors.completed }]}>
          <Text style={styles.statNumber}>{completedCount}</Text>
          <Text style={styles.statLabel}>Done</Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          {quickActions.map((action) => (
            <TouchableOpacity
              key={action.label}
              style={styles.actionCard}
              onPress={() => router.push(action.route as any)}
              activeOpacity={0.7}>
              <View style={[styles.actionIconBg, { backgroundColor: action.color + '18' }]}>
                <Ionicons name={action.icon} size={24} color={action.color} />
              </View>
              <Text style={styles.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Overview bar */}
      <View style={styles.section}>
        <View style={styles.overviewBar}>
          <View style={styles.overviewItem}>
            <Ionicons name="people" size={18} color={AppColors.primary} />
            <Text style={styles.overviewValue}>{uniquePatients}</Text>
            <Text style={styles.overviewLabel}>Total Patients</Text>
          </View>
          <View style={styles.overviewDivider} />
          <View style={styles.overviewItem}>
            <Ionicons name="checkmark-done" size={18} color={AppColors.confirmed} />
            <Text style={styles.overviewValue}>{completedCount}</Text>
            <Text style={styles.overviewLabel}>Consultations</Text>
          </View>
          <View style={styles.overviewDivider} />
          <View style={styles.overviewItem}>
            <Ionicons name="today" size={18} color={AppColors.pending} />
            <Text style={styles.overviewValue}>{todayAppointments.length}</Text>
            <Text style={styles.overviewLabel}>Today's Queue</Text>
          </View>
        </View>
      </View>

      {/* Upcoming Appointments */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Upcoming Appointments</Text>
          <TouchableOpacity onPress={() => router.push('/(doctor)/appointments')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>
        {upcomingAppointments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-outline" size={36} color={AppColors.textLight} />
            <Text style={styles.emptyText}>No upcoming appointments</Text>
          </View>
        ) : (
          upcomingAppointments.map((apt) => (
            <View key={apt.appointment_id} style={styles.aptCard}>
              <View style={styles.aptRow}>
                <View style={styles.aptIcon}>
                  <Ionicons name="person" size={18} color={AppColors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.aptPatient}>
                    {apt.patient?.full_name || apt.patient_name || 'Patient'}
                  </Text>
                  <Text style={styles.aptTime}>
                    {formatDisplayDate(apt.appointment_date)} at {apt.appointment_time}
                  </Text>
                </View>
                <StatusBadge status={apt.status} />
              </View>
              {apt.reason && <Text style={styles.aptReason}>{apt.reason}</Text>}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  greeting: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
    backgroundColor: AppColors.white,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  greetHello: { fontSize: 15, color: AppColors.textSecondary },
  greetName: { fontSize: 24, fontWeight: '700', color: AppColors.text, marginTop: 2 },
  greetSubtext: { fontSize: 13, color: AppColors.primary, marginTop: 4, fontWeight: '500' },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginTop: 20,
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: AppColors.white,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderLeftWidth: 3,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  statNumber: { fontSize: 20, fontWeight: '700', color: AppColors.text },
  statLabel: { fontSize: 11, color: AppColors.textSecondary, marginTop: 2 },
  section: { paddingHorizontal: 20, marginTop: 24 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: AppColors.text, marginBottom: 14 },
  seeAll: { fontSize: 14, fontWeight: '600', color: AppColors.primary, marginBottom: 14 },

  // Quick actions grid
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    width: '47%',
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  actionIconBg: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.text,
    textAlign: 'center',
    lineHeight: 18,
  },

  // Overview bar
  overviewBar: {
    flexDirection: 'row',
    backgroundColor: AppColors.white,
    borderRadius: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  overviewItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  overviewValue: { fontSize: 18, fontWeight: '700', color: AppColors.text },
  overviewLabel: { fontSize: 11, color: AppColors.textSecondary },
  overviewDivider: {
    width: 1,
    backgroundColor: AppColors.border,
  },

  // Appointment cards
  emptyCard: {
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  emptyText: { fontSize: 14, color: AppColors.textSecondary },
  aptCard: {
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  aptRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  aptIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aptPatient: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  aptTime: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  aptReason: {
    fontSize: 12,
    color: AppColors.textSecondary,
    marginTop: 8,
    paddingLeft: 48,
    fontStyle: 'italic',
  },
});
