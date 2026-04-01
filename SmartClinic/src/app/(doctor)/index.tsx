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

  const upcomingAppointments = appointments
    .filter((a) => a.status === 'Pending' || a.status === 'Confirmed')
    .slice(0, 5);

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />}>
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
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/(doctor)/consultation')}>
            <Ionicons name="clipboard-outline" size={24} color={AppColors.primary} />
            <Text style={styles.actionLabel}>Record{'\n'}Consultation</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/(doctor)/prescriptions')}>
            <Ionicons name="medkit-outline" size={24} color={AppColors.secondary} />
            <Text style={styles.actionLabel}>Create{'\n'}Prescription</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Upcoming Appointments */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Upcoming Appointments</Text>
        {upcomingAppointments.length === 0 ? (
          <View style={styles.emptyCard}>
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
                    {apt.patient?.full_name || `Patient #${apt.patient_id}`}
                  </Text>
                  <Text style={styles.aptTime}>
                    {apt.appointment_date} at {apt.appointment_time}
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
  sectionTitle: { fontSize: 18, fontWeight: '700', color: AppColors.text, marginBottom: 14 },
  actionsRow: { flexDirection: 'row', gap: 12 },
  actionCard: {
    flex: 1,
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.text,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyCard: {
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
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
