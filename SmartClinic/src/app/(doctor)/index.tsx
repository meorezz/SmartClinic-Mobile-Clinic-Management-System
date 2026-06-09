import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import * as api from '@/services/api';
import type { Appointment } from '@/types';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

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
  const { unreadCount } = useNotifications();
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
  const todayAppointments = appointments.filter(
    (a) => a.appointment_date === todayStr && (a.status === 'Pending' || a.status === 'Confirmed')
  );
  const pendingCount = appointments.filter((a) => a.status === 'Pending').length;
  const confirmedCount = appointments.filter((a) => a.status === 'Confirmed').length;
  const completedCount = appointments.filter((a) => a.status === 'Completed').length;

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

  const uniquePatients = new Set(appointments.map((a) => a.patient_id)).size;

  const stats: { label: string; value: number | string; icon: IconName; bg: string; color: string }[] = [
    { label: 'Today',     value: todayAppointments.length, icon: 'calendar-today',  bg: '#E6E3FA', color: '#1E0E62' },
    { label: 'Pending',   value: pendingCount,             icon: 'clock-time-four', bg: '#FFF4DC', color: '#C7891A' },
    { label: 'Confirmed', value: confirmedCount,           icon: 'check-circle',    bg: '#DFF6E8', color: '#06A357' },
    { label: 'Done',      value: completedCount,           icon: 'check-all',       bg: '#E0F0FF', color: '#1E6FFF' },
  ];

  const quickActions: { icon: IconName; label: string; route: string; bg: string; color: string }[] = [
    { icon: 'calendar-outline',      label: 'My\nAppointments',   route: '/(doctor)/appointments', bg: '#E6E3FA', color: '#1E0E62' },
    { icon: 'clipboard-outline',     label: 'Start\nConsultation',route: '/(doctor)/consultation', bg: '#FFF4DC', color: '#C7891A' },
    { icon: 'account-group-outline', label: 'Patient\nRecords',   route: '/(doctor)/patients',     bg: '#DFF6E8', color: '#06A357' },
    { icon: 'chat-outline',          label: 'Violet',             route: '/(doctor)/chat',         bg: '#E0F0FF', color: '#1E6FFF' },
  ];

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />
      }>
      <View style={styles.greeting}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greetHello}>Good Day,</Text>
          <Text style={styles.greetName}>Dr. {doctorName}</Text>
          <Text style={styles.greetSubtext}>{user?.doctor?.specialization || 'General Practice'}</Text>
        </View>
        <TouchableOpacity
          style={styles.bellBtn}
          activeOpacity={0.7}
          onPress={() => router.push('/(doctor)/notifications')}>
          <MaterialCommunityIcons name="bell-outline" size={22} color={AppColors.primary} />
          {unreadCount > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Hero banner */}
      <View style={styles.bannerWrapper}>
        <View style={styles.banner}>
          <View style={styles.bannerCircleLg} />
          <View style={styles.bannerCircleSm} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.bannerKicker}>TODAY'S QUEUE</Text>
            <Text style={styles.bannerTitle}>
              {todayAppointments.length} {todayAppointments.length === 1 ? 'appointment' : 'appointments'}{'\n'}scheduled today
            </Text>
            <TouchableOpacity
              style={styles.bannerCta}
              onPress={() => router.push('/(doctor)/appointments')}
              activeOpacity={0.85}>
              <Text style={styles.bannerCtaText}>View Queue</Text>
              <MaterialCommunityIcons name="arrow-right" size={14} color={AppColors.primaryDark} />
            </TouchableOpacity>
          </View>
          <Image
            source={require('../../../assets/images/doctor_dashboard.png')}
            style={styles.bannerImage}
            resizeMode="contain"
          />
        </View>
      </View>

      {/* Stats grid */}
      <View style={styles.statsGrid}>
        {stats.map((s) => (
          <View key={s.label} style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: s.bg }]}>
              <MaterialCommunityIcons name={s.icon} size={18} color={s.color} />
            </View>
            <Text style={styles.statNumber}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          {quickActions.map((action) => (
            <TouchableOpacity
              key={action.label}
              style={styles.actionCard}
              onPress={() => router.push(action.route as any)}
              activeOpacity={0.7}>
              <View style={[styles.actionIconBg, { backgroundColor: action.bg }]}>
                <MaterialCommunityIcons name={action.icon} size={24} color={action.color} />
              </View>
              <Text style={styles.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.overviewBar}>
          <View style={styles.overviewItem}>
            <MaterialCommunityIcons name="account-group" size={18} color="#1E6FFF" />
            <Text style={styles.overviewValue}>{uniquePatients}</Text>
            <Text style={styles.overviewLabel}>Total Patients</Text>
          </View>
          <View style={styles.overviewDivider} />
          <View style={styles.overviewItem}>
            <MaterialCommunityIcons name="check-all" size={18} color="#06A357" />
            <Text style={styles.overviewValue}>{completedCount}</Text>
            <Text style={styles.overviewLabel}>Consultations</Text>
          </View>
          <View style={styles.overviewDivider} />
          <View style={styles.overviewItem}>
            <MaterialCommunityIcons name="calendar-today" size={18} color="#C7891A" />
            <Text style={styles.overviewValue}>{todayAppointments.length}</Text>
            <Text style={styles.overviewLabel}>Today's Queue</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Upcoming Appointments</Text>
          <TouchableOpacity onPress={() => router.push('/(doctor)/appointments')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>
        {upcomingAppointments.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBg}>
              <MaterialCommunityIcons name="calendar-outline" size={28} color={AppColors.primary} />
            </View>
            <Text style={styles.emptyText}>No upcoming appointments</Text>
          </View>
        ) : (
          upcomingAppointments.map((apt) => (
            <View key={apt.appointment_id} style={styles.aptCard}>
              <View style={styles.aptRow}>
                <View style={styles.aptIcon}>
                  <MaterialCommunityIcons name="account" size={20} color={AppColors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.aptPatient} numberOfLines={1}>
                    {apt.patient?.full_name || apt.patient_name || 'Patient'}
                  </Text>
                  <View style={styles.aptMetaRow}>
                    <MaterialCommunityIcons name="calendar-outline" size={12} color={AppColors.textSecondary} />
                    <Text style={styles.aptTime}>
                      {formatDisplayDate(apt.appointment_date)} · {apt.appointment_time}
                    </Text>
                  </View>
                </View>
                <StatusBadge status={apt.status} />
              </View>
              {apt.reason ? <Text style={styles.aptReason}>{apt.reason}</Text> : null}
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
    paddingTop: 16,
    paddingBottom: 8,
  },
  greetHello: { fontSize: 14, color: AppColors.textSecondary },
  greetName: { fontSize: 22, fontWeight: '800', color: AppColors.text, marginTop: 2, letterSpacing: -0.3 },
  greetSubtext: { fontSize: 13, color: AppColors.primary, marginTop: 4, fontWeight: '600' },
  bellBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: AppColors.surface,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: AppColors.border,
  },
  bellBadge: {
    position: 'absolute', top: 6, right: 6,
    minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: '#E53935',
    alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5, borderColor: AppColors.white,
  },
  bellBadgeText: { fontSize: 9, fontWeight: '800', color: '#fff' },
  bannerWrapper: { paddingHorizontal: 20, marginTop: 14 },
  banner: {
    backgroundColor: AppColors.primary,
    borderRadius: 20, padding: 20,
    overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center',
    minHeight: 130,
  },
  bannerCircleLg: { position: 'absolute', right: -40, top: -40, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.06)' },
  bannerCircleSm: { position: 'absolute', right: 60, bottom: -20, width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,203,69,0.10)' },
  bannerKicker: { fontSize: 11, fontWeight: '700', color: AppColors.secondary, letterSpacing: 1.4 },
  bannerTitle: { fontSize: 18, fontWeight: '800', color: AppColors.white, lineHeight: 24, letterSpacing: -0.2 },
  bannerCta: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: AppColors.secondary,
    paddingHorizontal: 16, paddingVertical: 9,
    borderRadius: 999, alignSelf: 'flex-start', marginTop: 6,
  },
  bannerCtaText: { color: AppColors.primaryDark, fontSize: 13, fontWeight: '700' },
  bannerImage: {
    width: 300, height: 160,
    position: 'absolute', right: -50, bottom: 0,
  },
  bannerBadge: {
    width: 64, height: 64, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center', justifyContent: 'center', marginLeft: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    paddingHorizontal: 20, marginTop: 18, gap: 10,
  },
  statCard: {
    flex: 1, backgroundColor: AppColors.white,
    borderRadius: 16, padding: 12, gap: 6,
    borderWidth: 1, borderColor: AppColors.border,
  },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statNumber: { fontSize: 18, fontWeight: '800', color: AppColors.text },
  statLabel: { fontSize: 11, color: AppColors.textSecondary, fontWeight: '600' },
  section: { paddingHorizontal: 20, marginTop: 24 },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: AppColors.text, marginBottom: 14, letterSpacing: -0.2 },
  seeAll: { fontSize: 13, fontWeight: '700', color: AppColors.primary, marginBottom: 14 },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  actionCard: {
    width: '47%', backgroundColor: AppColors.white,
    borderRadius: 18, padding: 16,
    alignItems: 'center', gap: 10,
    borderWidth: 1, borderColor: AppColors.border,
  },
  actionIconBg: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionLabel: {
    fontSize: 13, fontWeight: '700', color: AppColors.text,
    textAlign: 'center', lineHeight: 18,
  },
  overviewBar: {
    flexDirection: 'row', backgroundColor: AppColors.white,
    borderRadius: 18, paddingVertical: 18,
    borderWidth: 1, borderColor: AppColors.border,
  },
  overviewItem: { flex: 1, alignItems: 'center', gap: 4 },
  overviewValue: { fontSize: 18, fontWeight: '800', color: AppColors.text },
  overviewLabel: { fontSize: 11, color: AppColors.textSecondary, fontWeight: '600' },
  overviewDivider: { width: 1, backgroundColor: AppColors.border },
  emptyCard: {
    backgroundColor: AppColors.white,
    borderRadius: 18, padding: 24,
    alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: AppColors.border,
  },
  emptyIconBg: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: AppColors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  emptyText: { fontSize: 14, color: AppColors.textSecondary, fontWeight: '500' },
  aptCard: {
    backgroundColor: AppColors.white,
    borderRadius: 18, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: AppColors.border,
  },
  aptRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  aptIcon: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: AppColors.surface,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: AppColors.border,
  },
  aptPatient: { fontSize: 15, fontWeight: '700', color: AppColors.text },
  aptMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  aptTime: { fontSize: 12, color: AppColors.textSecondary, fontWeight: '500' },
  aptReason: {
    fontSize: 13, color: AppColors.textSecondary,
    marginTop: 10, paddingLeft: 56, lineHeight: 18,
  },
});
