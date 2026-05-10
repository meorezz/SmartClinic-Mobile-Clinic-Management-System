import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/types';

const roles: {
  role: UserRole;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  description: string;
  bg: string;
  color: string;
}[] = [
  {
    role: 'Patient',
    icon: 'account-outline',
    label: 'Patient',
    description: 'Book appointments, view prescriptions & make payments',
    bg: '#E6E3FA',
    color: '#1E0E62',
  },
  {
    role: 'Doctor',
    icon: 'medical-bag',
    label: 'Doctor',
    description:
      'Manage consultations, access patient medical histories, record consultation notes & manage prescriptions',
    bg: '#DFF6E8',
    color: '#06A357',
  },
  {
    role: 'Staff',
    icon: 'account-group-outline',
    label: 'Clinic Staff',
    description: 'Manage patient registration, appointments, billing, & generating reports.',
    bg: '#FFF4DC',
    color: '#C7891A',
  },
];

export default function RoleSelectScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { setSelectedRole } = useAuth();

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    router.push('/login');
  };

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top + 12 }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={AppColors.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.header}>
        <View style={styles.kickerChip}>
          <Text style={styles.kickerText}>GET STARTED</Text>
        </View>
        <Text style={styles.title}>Select Your Role</Text>
        <Text style={styles.subtitle}>Choose how you'd like to use SmartClinic.</Text>
      </View>

      <View style={styles.rolesContainer}>
        {roles.map((item) => (
          <TouchableOpacity
            key={item.role}
            style={styles.roleCard}
            onPress={() => handleRoleSelect(item.role)}
            activeOpacity={0.85}>
            <View style={[styles.roleIconContainer, { backgroundColor: item.bg }]}>
              <MaterialCommunityIcons name={item.icon} size={28} color={item.color} />
            </View>
            <View style={styles.roleInfo}>
              <Text style={styles.roleLabel}>{item.label}</Text>
              <Text style={styles.roleDescription} numberOfLines={3}>
                {item.description}
              </Text>
            </View>
            <View style={styles.chevronWrap}>
              <MaterialCommunityIcons name="chevron-right" size={18} color={AppColors.primary} />
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background, paddingHorizontal: 24 },
  topBar: { flexDirection: 'row', alignItems: 'center' },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  header: { marginTop: 24, marginBottom: 32 },
  kickerChip: {
    alignSelf: 'flex-start',
    backgroundColor: AppColors.surface,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  kickerText: { fontSize: 11, fontWeight: '800', color: AppColors.primary, letterSpacing: 1.4 },
  title: { fontSize: 30, fontWeight: '800', color: AppColors.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: AppColors.textSecondary, marginTop: 8, lineHeight: 20 },
  rolesContainer: { gap: 14 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.white,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: AppColors.border,
    gap: 16,
  },
  roleIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleInfo: { flex: 1, gap: 4 },
  roleLabel: { fontSize: 17, fontWeight: '800', color: AppColors.text, letterSpacing: -0.2 },
  roleDescription: { fontSize: 12, color: AppColors.textSecondary, lineHeight: 17 },
  chevronWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
