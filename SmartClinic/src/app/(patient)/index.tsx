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
  TextInput,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { StatusBadge } from '@/components/StatusBadge';
import * as api from '@/services/api';
import type { Appointment } from '@/types';
import { useFocusEffect } from '@react-navigation/native';

export default function PatientDashboard() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const [upcomingAppointments, setUpcomingAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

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

  const quickActions: {
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    label: string;
    route: string;
    bg: string;
    color: string;
  }[] = [
    { icon: 'calendar-outline',        label: 'Book\nAppointment',  route: '/(patient)/appointments',    bg: '#E6E3FA', color: '#1E0E62' },
    { icon: 'clock-outline',           label: 'My\nAppointments',   route: '/(patient)/appointments',    bg: '#FFF4DC', color: '#C7891A' },
    { icon: 'file-document-outline',   label: 'Medical\nRecords',   route: '/(patient)/medical-records', bg: '#DFF6E8', color: '#06A357' },
    { icon: 'medical-bag',             label: 'View\nPrescriptions',route: '/(patient)/prescriptions',   bg: '#FFE5E5', color: '#E53935' },
    { icon: 'credit-card-outline',     label: 'Billing &\nPayments',route: '/(patient)/billing',         bg: '#E0F0FF', color: '#1E6FFF' },
  ];

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />
      }>
      <View style={styles.greeting}>
        <View style={styles.greetingLeft}>
          <Text style={styles.greetingHello}>Hello,</Text>
          <Text style={styles.greetingName}>{patientName}</Text>
          <Text style={styles.greetingSubtext}>How are you feeling today?</Text>
        </View>
        <TouchableOpacity
          style={styles.bellBtn}
          activeOpacity={0.7}
          onPress={() => router.push('/(patient)/notifications')}>
          <MaterialCommunityIcons name="bell-outline" size={22} color={AppColors.primary} />
          {unreadCount > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrapper}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={20} color={AppColors.textLight} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search doctors, records..."
            placeholderTextColor={AppColors.textLight}
            value={search}
            onChangeText={setSearch}
          />
          <View style={styles.searchDivider} />
          <MaterialCommunityIcons name="tune-variant" size={20} color={AppColors.primary} />
        </View>
      </View>

      <View style={styles.bannerWrapper}>
        <View style={styles.banner}>
          <View style={styles.bannerCircleLg} />
          <View style={styles.bannerCircleSm} />
          <View style={styles.bannerContent}>
            <Text style={styles.bannerKicker}>SmartClinic</Text>
            <Text style={styles.bannerTitle}>Your health,{'\n'}one tap away</Text>
            <TouchableOpacity
              style={styles.bannerCta}
              onPress={() => router.push('/(patient)/appointments')}
              activeOpacity={0.85}>
              <Text style={styles.bannerCtaText}>Book Now</Text>
              <MaterialCommunityIcons name="arrow-right" size={14} color={AppColors.primaryDark} />
            </TouchableOpacity>
          </View>
          <Image
            source={require('../../../assets/images/patient_experience.png')}
            style={styles.bannerImage}
            resizeMode="contain"
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Categories</Text>
        <View style={styles.quickGrid}>
          {quickActions.map((action) => (
            <TouchableOpacity
              key={action.label}
              style={styles.quickCard}
              onPress={() => router.push(action.route as any)}
              activeOpacity={0.7}>
              <View style={[styles.quickIconBg, { backgroundColor: action.bg }]}>
                <MaterialCommunityIcons name={action.icon} size={24} color={action.color} />
              </View>
              <Text style={styles.quickLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Upcoming Appointments</Text>
          <TouchableOpacity onPress={() => router.push('/(patient)/appointments')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>

        {upcomingAppointments.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBg}>
              <MaterialCommunityIcons name="calendar-outline" size={32} color={AppColors.primary} />
            </View>
            <Text style={styles.emptyText}>No upcoming appointments</Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => router.push('/(patient)/appointments')}
              activeOpacity={0.85}>
              <Text style={styles.emptyBtnText}>Book Now</Text>
            </TouchableOpacity>
          </View>
        ) : (
          upcomingAppointments.map((apt) => (
            <View key={apt.appointment_id} style={styles.appointmentCard}>
              <View style={styles.aptRow}>
                <View style={styles.aptAvatar}>
                  <MaterialCommunityIcons name="account" size={22} color={AppColors.primary} />
                </View>
                <View style={styles.aptInfo}>
                  <Text style={styles.aptDoctor} numberOfLines={1}>
                    Dr. {apt.doctor?.full_name || apt.doctor_name || 'Doctor'}
                  </Text>
                  <View style={styles.aptMetaRow}>
                    <MaterialCommunityIcons name="calendar-outline" size={12} color={AppColors.textSecondary} />
                    <Text style={styles.aptTime}>
                      {apt.appointment_date} · {apt.appointment_time}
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
  greetingLeft: { flex: 1 },
  greetingHello: { fontSize: 14, color: AppColors.textSecondary },
  greetingName: {
    fontSize: 22,
    fontWeight: '800',
    color: AppColors.text,
    marginTop: 2,
    letterSpacing: -0.3,
  },
  greetingSubtext: { fontSize: 13, color: AppColors.textLight, marginTop: 4 },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  bellBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#E53935',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: AppColors.white,
  },
  bellBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#fff',
  },
  searchWrapper: { paddingHorizontal: 20, marginTop: 16 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: AppColors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  searchInput: { flex: 1, fontSize: 14, color: AppColors.text, padding: 0 },
  searchDivider: { width: 1, height: 18, backgroundColor: AppColors.borderDark },
  bannerWrapper: { paddingHorizontal: 20, marginTop: 18 },
  banner: {
    backgroundColor: AppColors.primary,
    borderRadius: 20,
    padding: 20,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 130,
  },
  bannerCircleLg: {
    position: 'absolute',
    right: -40,
    top: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  bannerCircleSm: {
    position: 'absolute',
    right: 60,
    bottom: -20,
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255,203,69,0.10)',
  },
  bannerContent: { flex: 1, gap: 8 },
  bannerImage: {
    width: 250, height: 180,
    position: 'absolute', right: -20, bottom: -10,
  },
  bannerKicker: {
    fontSize: 11,
    fontWeight: '700',
    color: AppColors.secondary,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: AppColors.white,
    lineHeight: 26,
    letterSpacing: -0.3,
  },
  bannerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.secondary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  bannerCtaText: { color: AppColors.primaryDark, fontSize: 13, fontWeight: '700' },
  bannerBadge: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  section: { paddingHorizontal: 20, marginTop: 26 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: AppColors.text,
    marginBottom: 14,
    letterSpacing: -0.2,
  },
  seeAll: { fontSize: 13, fontWeight: '700', color: AppColors.primary, marginBottom: 14 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  quickCard: {
    width: '47%',
    backgroundColor: AppColors.white,
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  quickIconBg: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: AppColors.text,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyCard: {
    backgroundColor: AppColors.white,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  emptyIconBg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { fontSize: 14, color: AppColors.textSecondary, fontWeight: '500' },
  emptyBtn: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 999,
  },
  emptyBtnText: { color: AppColors.white, fontSize: 14, fontWeight: '700' },
  appointmentCard: {
    backgroundColor: AppColors.white,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  aptRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  aptAvatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  aptInfo: { flex: 1, gap: 4 },
  aptDoctor: { fontSize: 15, fontWeight: '700', color: AppColors.text },
  aptMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  aptTime: { fontSize: 12, color: AppColors.textSecondary, fontWeight: '500' },
  aptReason: {
    fontSize: 13,
    color: AppColors.textSecondary,
    marginTop: 10,
    paddingLeft: 60,
    lineHeight: 18,
  },
});
