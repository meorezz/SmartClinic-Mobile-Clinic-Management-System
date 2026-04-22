import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/types';

const roles: { role: UserRole; icon: keyof typeof Ionicons.glyphMap; label: string; description: string }[] = [
  {
    role: 'Patient',
    icon: 'person-outline',
    label: 'Patient',
    description: 'Book appointments, view prescriptions & make payments',
  },
  {
    role: 'Doctor',
    icon: 'medkit-outline',
    label: 'Doctor',
    description: 'Manage consultations, access patient medical histories, record consultation notes & manage prescriptions',
  },
  {
    role: 'Staff',
    icon: 'people-outline',
    label: 'Clinic Staff',
    description: 'Manage patient registration, appointments, billing, & generating reports.',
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
    <View style={[styles.container, { paddingTop: insets.top + 20, paddingBottom: insets.bottom }]}>
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={24} color={AppColors.text} />
      </TouchableOpacity>

      <View style={styles.header}>
        <Text style={styles.title}>Select Your Role</Text>
        <Text style={styles.subtitle}>
          Select as:
        </Text>
      </View>

      <View style={styles.rolesContainer}>
        {roles.map((item) => (
          <TouchableOpacity
            key={item.role}
            style={styles.roleCard}
            onPress={() => handleRoleSelect(item.role)}
            activeOpacity={0.7}>
            <View style={styles.roleIconContainer}>
              <Ionicons name={item.icon} size={32} color={AppColors.primary} />
            </View>
            <View style={styles.roleInfo}>
              <Text style={styles.roleLabel}>{item.label}</Text>
              <Text style={styles.roleDescription}>{item.description}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={AppColors.textLight} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.white,
    paddingHorizontal: 24,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    marginTop: 32,
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: AppColors.text,
  },
  subtitle: {
    fontSize: 15,
    color: AppColors.textSecondary,
    marginTop: 8,
  },
  rolesContainer: {
    gap: 16,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.white,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: AppColors.border,
    gap: 16,
    shadowColor: AppColors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  roleIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleInfo: {
    flex: 1,
  },
  roleLabel: {
    fontSize: 17,
    fontWeight: '600',
    color: AppColors.text,
  },
  roleDescription: {
    fontSize: 13,
    color: AppColors.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
});
