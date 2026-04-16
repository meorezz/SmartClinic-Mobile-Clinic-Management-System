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
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components/StatusBadge';
import * as api from '@/services/api';
import type { Appointment } from '@/types';
import { useFocusEffect } from '@react-navigation/native';

export default function PatientDashboard() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [upcomingAppointments, setUpcomingAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const patientName = user?.patient?.full_name || user?.username || 'Patient';

  const loadData = useCallback(async () => {
    try {
      const appointments = await api.getAppointments();
      const upcoming = appointments
        .filter((a) => a.status === 'Pending' || a.status === 'Confirmed')
        .slice(0, 3);
      setUpcomingAppointments(upcoming);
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

  const quickActions = [
    { icon: 'calendar-outline' as const, label: 'Book\nAppointment', route: '/(patient)/appointments' },
    { icon: 'time-outline' as const, label: 'My\nAppointments', route: '/(patient)/appointments' },
    { icon: 'document-text-outline' as const, label: 'Medical\nRecords', route: '/(patient)/medical-records' },
    { icon: 'medkit-outline' as const, label: 'View\nPrescriptions', route: '/(patient)/prescriptions' },
    { icon: 'card-outline' as const, label: 'Billing &\nPayments', route: '/(patient)/billing' },
  ];

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />}>
      {/* Greeting */}
      <View style={styles.greeting}>
        <View style={styles.greetingLeft}>
          <Text style={styles.greetingHello}>Hello,</Text>
          <Text style={styles.greetingName}>{patientName}</Text>
          <Text style={styles.greetingSubtext}>How are you feeling today?</Text>
        </View>
        <View style={styles.avatarContainer}>
          <Ionicons name="person" size={28} color={AppColors.primary} />
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickGrid}>
          {quickActions.map((action) => (
            <TouchableOpacity
              key={action.label}
              style={styles.quickCard}
              onPress={() => router.push(action.route as any)}
              activeOpacity={0.7}>
              <View style={styles.quickIconBg}>
                <Ionicons name={action.icon} size={24} color={AppColors.primary} />
              </View>
              <Text style={styles.quickLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Upcoming Appointments */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Upcoming Appointments</Text>
          <TouchableOpacity onPress={() => router.push('/(patient)/appointments')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>

        {upcomingAppointments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-outline" size={40} color={AppColors.textLight} />
            <Text style={styles.emptyText}>No upcoming appointments</Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => router.push('/(patient)/appointments')}>
              <Text style={styles.emptyBtnText}>Book Now</Text>
            </TouchableOpacity>
          </View>
        ) : (
          upcomingAppointments.map((apt) => (
            <View key={apt.appointment_id} style={styles.appointmentCard}>
              <View style={styles.aptRow}>
                <View style={styles.aptIconBg}>
                  <Ionicons name="calendar" size={20} color={AppColors.primary} />
                </View>
                <View style={styles.aptInfo}>
                  <Text style={styles.aptDoctor}>
                    Dr. {apt.doctor?.full_name || apt.doctor_name || 'Doctor'}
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
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  greeting: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
    backgroundColor: AppColors.white,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: AppColors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  greetingLeft: {},
  greetingHello: {
    fontSize: 15,
    color: AppColors.textSecondary,
  },
  greetingName: {
    fontSize: 24,
    fontWeight: '700',
    color: AppColors.text,
    marginTop: 2,
  },
  greetingSubtext: {
    fontSize: 13,
    color: AppColors.textLight,
    marginTop: 4,
  },
  avatarContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 14,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.primary,
    marginBottom: 14,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quickCard: {
    width: '47%',
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  quickIconBg: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.text,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyCard: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  emptyText: {
    fontSize: 14,
    color: AppColors.textSecondary,
  },
  emptyBtn: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyBtnText: {
    color: AppColors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  appointmentCard: {
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  aptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  aptIconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aptInfo: {
    flex: 1,
  },
  aptDoctor: {
    fontSize: 15,
    fontWeight: '600',
    color: AppColors.text,
  },
  aptTime: {
    fontSize: 13,
    color: AppColors.textSecondary,
    marginTop: 2,
  },
  aptReason: {
    fontSize: 13,
    color: AppColors.textSecondary,
    marginTop: 8,
    paddingLeft: 52,
  },
});
