import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';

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

  const profileItems = [
    { icon: 'person-outline' as const, label: 'Full Name', value: patient?.full_name || '-' },
    { icon: 'mail-outline' as const, label: 'Email', value: user?.email || '-' },
    { icon: 'call-outline' as const, label: 'Phone', value: user?.phone_number || '-' },
    { icon: 'calendar-outline' as const, label: 'Date of Birth', value: patient?.date_of_birth || '-' },
    { icon: 'male-female-outline' as const, label: 'Gender', value: patient?.gender || '-' },
    { icon: 'location-outline' as const, label: 'Address', value: patient?.address || 'Not provided' },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Profile</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}>
        {/* Avatar Section */}
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={40} color={AppColors.primary} />
          </View>
          <Text style={styles.avatarName}>{patient?.full_name || user?.username}</Text>
          <View style={styles.roleChip}>
            <Text style={styles.roleChipText}>Patient</Text>
          </View>
        </View>

        {/* Profile Details */}
        <View style={styles.card}>
          {profileItems.map((item, idx) => (
            <View
              key={item.label}
              style={[styles.profileRow, idx < profileItems.length - 1 && styles.profileRowBorder]}>
              <View style={styles.profileIcon}>
                <Ionicons name={item.icon} size={18} color={AppColors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileLabel}>{item.label}</Text>
                <Text style={styles.profileValue}>{item.value}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Sign Out */}
        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
          <Ionicons name="log-out-outline" size={20} color={AppColors.error} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: AppColors.white,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  avatarSection: { alignItems: 'center', marginBottom: 24 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 3,
    borderColor: AppColors.primaryLight,
  },
  avatarName: { fontSize: 20, fontWeight: '700', color: AppColors.text },
  roleChip: {
    backgroundColor: AppColors.surface,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 6,
  },
  roleChipText: { fontSize: 13, fontWeight: '600', color: AppColors.primary },
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 14,
  },
  profileRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  profileIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileLabel: { fontSize: 12, color: AppColors.textSecondary },
  profileValue: { fontSize: 15, fontWeight: '500', color: AppColors.text, marginTop: 2 },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: AppColors.error,
    backgroundColor: AppColors.white,
  },
  signOutText: { fontSize: 15, fontWeight: '600', color: AppColors.error },
});
