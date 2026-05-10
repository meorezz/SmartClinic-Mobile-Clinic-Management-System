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
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import * as api from '@/services/api';
import type { Appointment, Billing } from '@/types';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export default function StaffDashboard() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [billings, setBillings] = useState<Billing[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const staffName = user?.clinic_staff?.full_name || user?.username || 'Staff';

  const loadData = useCallback(async () => {
    try {
      const [appts, bills] = await Promise.all([api.getAppointments(), api.getAllBillings()]);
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

  const stats: { label: string; value: number | string; icon: IconName; bg: string; color: string }[] = [
    { label: "Today's Appts", value: todayAppts.length,             icon: 'calendar-today',  bg: '#E6E3FA', color: '#1E0E62' },
    { label: 'Pending',       value: pendingCount,                  icon: 'clock-time-four', bg: '#FFF4DC', color: '#C7891A' },
    { label: 'Unpaid Bills',  value: unpaidCount,                   icon: 'alert-circle',    bg: '#FFE5E5', color: '#E53935' },
    { label: 'Revenue',       value: `RM ${totalRevenue.toFixed(0)}`,icon: 'cash',            bg: '#DFF6E8', color: '#06A357' },
  ];

  const quickActions: { icon: IconName; label: string; route: string; bg: string; color: string }[] = [
    { icon: 'calendar-outline',      label: 'Manage\nAppointments', route: '/(staff)/appointments', bg: '#E6E3FA', color: '#1E0E62' },
    { icon: 'account-group-outline', label: 'View\nPatients',       route: '/(staff)/patients',     bg: '#DFF6E8', color: '#06A357' },
    { icon: 'credit-card-outline',   label: 'Manage\nBilling',      route: '/(staff)/billing',      bg: '#FFF4DC', color: '#C7891A' },
    { icon: 'chart-bar',             label: 'Generate\nReports',    route: '/(staff)/reports',      bg: '#E0F0FF', color: '#1E6FFF' },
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
          <Text style={styles.greetHello}>Welcome,</Text>
          <Text style={styles.greetName}>{staffName}</Text>
          <Text style={styles.greetSubtext}>
            {user?.clinic_staff?.position || 'Clinic Staff'}
            {user?.clinic_staff?.department ? ` · ${user.clinic_staff.department}` : ''}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.bellBtn}
          activeOpacity={0.7}
          onPress={() => router.push('/(staff)/notifications')}>
          <MaterialCommunityIcons name="bell-outline" size={22} color={AppColors.primary} />
          {unreadCount > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.bannerWrapper}>
        <View style={styles.banner}>
          <View style={styles.bannerCircleLg} />
          <View style={styles.bannerCircleSm} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.bannerKicker}>OPERATIONS</Text>
            <Text style={styles.bannerTitle}>Manage your{'\n'}clinic with ease</Text>
            <TouchableOpacity
              style={styles.bannerCta}
              onPress={() => router.push('/(staff)/reports')}
              activeOpacity={0.85}>
              <Text style={styles.bannerCtaText}>View Reports</Text>
              <MaterialCommunityIcons name="arrow-right" size={14} color={AppColors.primaryDark} />
            </TouchableOpacity>
          </View>
          <Image
            source={require('../../../assets/images/clinicstaff_dashboard.png')}
            style={styles.bannerImage}
            resizeMode="contain"
          />
        </View>
      </View>

      <View style={styles.statsGrid}>
        {stats.map((s) => (
          <View key={s.label} style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: s.bg }]}>
              <MaterialCommunityIcons name={s.icon} size={18} color={s.color} />
            </View>
            <Text style={styles.statNumber} numberOfLines={1}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsRow}>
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
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Appointments</Text>
          <TouchableOpacity onPress={() => router.push('/(staff)/appointments')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>
        {appointments.slice(0, 4).map((apt) => {
          const dotColor =
            apt.status === 'Pending' ? '#C7891A' :
            apt.status === 'Confirmed' ? '#06A357' :
            apt.status === 'Completed' ? '#1E0E62' :
            '#E53935';
          return (
            <View key={apt.appointment_id} style={styles.aptCard}>
              <View style={styles.aptRow}>
                <View style={styles.aptIcon}>
                  <MaterialCommunityIcons name="account" size={20} color={AppColors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.aptPatient} numberOfLines={1}>
                    {apt.patient?.full_name || apt.patient_name || 'Patient'}
                  </Text>
                  <Text style={styles.aptDetails} numberOfLines={1}>
                    Dr. {apt.doctor?.full_name || apt.doctor_name || 'Doctor'} · {apt.appointment_date} {apt.appointment_time}
                  </Text>
                </View>
                <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
              </View>
            </View>
          );
        })}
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
    paddingTop: 16, paddingBottom: 8,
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
    borderRadius: 20, padding: 20, overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', minHeight: 130,
  },
  bannerCircleLg: { position: 'absolute', right: -40, top: -40, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.06)' },
  bannerCircleSm: { position: 'absolute', right: 60, bottom: -20, width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,203,69,0.10)' },
  bannerKicker: { fontSize: 11, fontWeight: '700', color: AppColors.secondary, letterSpacing: 1.4 },
  bannerTitle: { fontSize: 18, fontWeight: '800', color: AppColors.white, lineHeight: 24, letterSpacing: -0.2 },
  bannerCta: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: AppColors.secondary,
    paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999,
    alignSelf: 'flex-start', marginTop: 6,
  },
  bannerCtaText: { color: AppColors.primaryDark, fontSize: 13, fontWeight: '700' },
  bannerImage: {
    width: 300, height: 180,
    position: 'absolute', right: -80, bottom: -10,
  },
  bannerBadge: {
    width: 64, height: 64, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center', justifyContent: 'center', marginLeft: 12,
  },
  statsGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    paddingHorizontal: 20, marginTop: 18, gap: 10,
  },
  statCard: {
    width: '47%', backgroundColor: AppColors.white,
    borderRadius: 16, padding: 14, gap: 6,
    borderWidth: 1, borderColor: AppColors.border,
  },
  statIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statNumber: { fontSize: 18, fontWeight: '800', color: AppColors.text },
  statLabel: { fontSize: 12, color: AppColors.textSecondary, fontWeight: '600' },
  section: { paddingHorizontal: 20, marginTop: 24 },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 14,
  },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: AppColors.text, marginBottom: 14, letterSpacing: -0.2 },
  seeAll: { fontSize: 13, fontWeight: '700', color: AppColors.primary, marginBottom: 14 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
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
  aptCard: {
    backgroundColor: AppColors.white,
    borderRadius: 16, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: AppColors.border,
  },
  aptRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  aptIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: AppColors.surface,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: AppColors.border,
  },
  aptPatient: { fontSize: 14, fontWeight: '700', color: AppColors.text },
  aptDetails: { fontSize: 12, color: AppColors.textSecondary, marginTop: 3, fontWeight: '500' },
  statusDot: { width: 12, height: 12, borderRadius: 6 },
});
