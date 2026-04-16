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
import { useAuth } from '@/context/AuthContext';
import * as api from '@/services/api';
import type { Appointment, Billing } from '@/types';

export default function StaffDashboard() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [billings, setBillings] = useState<Billing[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const staffName = user?.clinic_staff?.full_name || user?.username || 'Staff';

  const loadData = useCallback(async () => {
    try {
      const [appts, bills] = await Promise.all([
        api.getAppointments(),
        api.getAllBillings(),
      ]);
      setAppointments(appts);
      setBillings(bills);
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
  const todayAppts = appointments.filter((a) => a.appointment_date === todayStr);
  const pendingCount = appointments.filter((a) => a.status === 'Pending').length;
  const unpaidCount = billings.filter((b) => b.payment_status === 'Unpaid').length;
  const totalRevenue = billings
    .filter((b) => b.payment_status === 'Paid')
    .reduce((sum, b) => sum + Number(b.total_amount), 0);

  const quickActions = [
    { icon: 'calendar-outline' as const, label: 'Manage\nAppointments', route: '/(staff)/appointments', color: AppColors.primary },
    { icon: 'people-outline' as const, label: 'View\nPatients', route: '/(staff)/patients', color: AppColors.secondary },
    { icon: 'card-outline' as const, label: 'Manage\nBilling', route: '/(staff)/billing', color: AppColors.primaryDark },
    { icon: 'bar-chart-outline' as const, label: 'Generate\nReports', route: '/(staff)/reports', color: '#7C3AED' },
  ];

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />}>
      {/* Greeting */}
      <View style={styles.greeting}>
        <View>
          <Text style={styles.greetHello}>Welcome,</Text>
          <Text style={styles.greetName}>{staffName}</Text>
          <Text style={styles.greetSubtext}>
            {user?.clinic_staff?.position || 'Clinic Staff'} {user?.clinic_staff?.department ? `- ${user.clinic_staff.department}` : ''}
          </Text>
        </View>
        <View style={styles.avatarCircle}>
          <Ionicons name="people" size={24} color={AppColors.primary} />
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: '#E0F2FE' }]}>
            <Ionicons name="today" size={20} color={AppColors.primary} />
          </View>
          <Text style={styles.statNumber}>{todayAppts.length}</Text>
          <Text style={styles.statLabel}>Today's Appts</Text>
        </View>
        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="time" size={20} color={AppColors.pending} />
          </View>
          <Text style={styles.statNumber}>{pendingCount}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: '#FEE2E2' }]}>
            <Ionicons name="alert-circle" size={20} color={AppColors.error} />
          </View>
          <Text style={styles.statNumber}>{unpaidCount}</Text>
          <Text style={styles.statLabel}>Unpaid Bills</Text>
        </View>
        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: '#D1FAE5' }]}>
            <Ionicons name="cash" size={20} color={AppColors.success} />
          </View>
          <Text style={styles.statNumber}>RM {totalRevenue.toFixed(0)}</Text>
          <Text style={styles.statLabel}>Revenue</Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsRow}>
          {quickActions.map((action) => (
            <TouchableOpacity
              key={action.label}
              style={styles.actionCard}
              onPress={() => router.push(action.route as any)}
              activeOpacity={0.7}>
              <View style={[styles.actionIconBg, { backgroundColor: AppColors.surface }]}>
                <Ionicons name={action.icon} size={24} color={action.color} />
              </View>
              <Text style={styles.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Recent Appointments */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Appointments</Text>
          <TouchableOpacity onPress={() => router.push('/(staff)/appointments')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>
        {appointments.slice(0, 4).map((apt) => (
          <View key={apt.appointment_id} style={styles.aptCard}>
            <View style={styles.aptRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.aptPatient}>
                  {apt.patient?.full_name || apt.patient_name || 'Patient'}
                </Text>
                <Text style={styles.aptDetails}>
                  Dr. {apt.doctor?.full_name || apt.doctor_name || 'Doctor'} - {apt.appointment_date} {apt.appointment_time}
                </Text>
              </View>
              <View style={[styles.statusDot, {
                backgroundColor:
                  apt.status === 'Pending' ? AppColors.pending :
                  apt.status === 'Confirmed' ? AppColors.confirmed :
                  apt.status === 'Completed' ? AppColors.completed :
                  AppColors.cancelled,
              }]} />
            </View>
          </View>
        ))}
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
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    marginTop: 20,
    gap: 10,
  },
  statCard: {
    width: '47%',
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: AppColors.border,
    gap: 6,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statNumber: { fontSize: 20, fontWeight: '700', color: AppColors.text },
  statLabel: { fontSize: 12, color: AppColors.textSecondary },
  section: { paddingHorizontal: 20, marginTop: 24 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: AppColors.text, marginBottom: 14 },
  seeAll: { fontSize: 14, fontWeight: '600', color: AppColors.primary, marginBottom: 14 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionCard: {
    width: '47%',
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  actionIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: AppColors.text,
    textAlign: 'center',
    lineHeight: 16,
  },
  aptCard: {
    backgroundColor: AppColors.white,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  aptRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aptPatient: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  aptDetails: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
});
