import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';

type IconName = keyof typeof Ionicons.glyphMap;

export default function PatientProfile() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const patient = user?.patient;

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/role-select');
        },
      },
    ]);
  };

  const profileItems: { icon: IconName; label: string; value: string; bg: string; color: string }[] = [
    { icon: 'person-outline',         label: 'Full Name',     value: patient?.full_name || '-',           bg: '#E6E3FA', color: '#1E0E62' },
    { icon: 'mail-outline',           label: 'Email',         value: user?.email || '-',                  bg: '#E0F0FF', color: '#1E6FFF' },
    { icon: 'call-outline',           label: 'Phone',         value: user?.phone_number || '-',           bg: '#DFF6E8', color: '#06A357' },
    { icon: 'calendar-outline',       label: 'Date of Birth', value: patient?.date_of_birth || '-',       bg: '#FFF4DC', color: '#C7891A' },
    { icon: 'male-female-outline',    label: 'Gender',        value: patient?.gender || '-',              bg: '#FFE5E5', color: '#E53935' },
    { icon: 'location-outline',       label: 'Address',       value: patient?.address || 'Not provided',  bg: '#E6E3FA', color: '#1E0E62' },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>My Profile</Text>
        <TouchableOpacity style={styles.headerBtn} activeOpacity={0.7}>
          <Ionicons name="create-outline" size={20} color={AppColors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}>
        {/* Hero card with avatar */}
        <View style={styles.heroCard}>
          <View style={styles.heroCircleLg} />
          <View style={styles.heroCircleSm} />
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={42} color={AppColors.primary} />
            </View>
          </View>
          <Text style={styles.avatarName}>{patient?.full_name || user?.username}</Text>
          <View style={styles.roleChip}>
            <View style={styles.roleChipDot} />
            <Text style={styles.roleChipText}>Patient</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>Account Details</Text>

        <View style={styles.card}>
          {profileItems.map((item, idx) => (
            <View
              key={item.label}
              style={[styles.profileRow, idx < profileItems.length - 1 && styles.profileRowBorder]}>
              <View style={[styles.profileIcon, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={18} color={item.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileLabel}>{item.label}</Text>
                <Text style={styles.profileValue} numberOfLines={2}>{item.value}</Text>
              </View>
            </View>
          ))}
        </View>

        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={20} color={AppColors.error} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  headerBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: AppColors.text, letterSpacing: -0.3 },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  heroCard: {
    backgroundColor: AppColors.primary,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
    overflow: 'hidden',
  },
  heroCircleLg: {
    position: 'absolute',
    right: -50,
    top: -50,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  heroCircleSm: {
    position: 'absolute',
    left: -30,
    bottom: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,203,69,0.10)',
  },
  avatarRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarName: { fontSize: 19, fontWeight: '800', color: AppColors.white, letterSpacing: -0.2 },
  roleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginTop: 8,
  },
  roleChipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: AppColors.secondary },
  roleChipText: { fontSize: 12, fontWeight: '700', color: AppColors.white, letterSpacing: 0.5 },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: AppColors.textSecondary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginLeft: 4,
  },
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 18,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 14 },
  profileRowBorder: { borderBottomWidth: 1, borderBottomColor: AppColors.border },
  profileIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileLabel: { fontSize: 11, color: AppColors.textSecondary, fontWeight: '600', letterSpacing: 0.3, textTransform: 'uppercase' },
  profileValue: { fontSize: 14, fontWeight: '700', color: AppColors.text, marginTop: 3 },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: AppColors.error,
    backgroundColor: AppColors.white,
  },
  signOutText: { fontSize: 15, fontWeight: '700', color: AppColors.error },
});
