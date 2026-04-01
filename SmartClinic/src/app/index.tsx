import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';

const { width } = Dimensions.get('window');

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isLoading, isAuthenticated, user } = useAuth();

  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      const role = user.role;
      if (role === 'Patient') router.replace('/(patient)');
      else if (role === 'Doctor') router.replace('/(doctor)');
      else if (role === 'Staff') router.replace('/(staff)');
    }
  }, [isLoading, isAuthenticated, user]);

  if (isLoading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={AppColors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.topSection}>
        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoIcon}>+</Text>
          </View>
        </View>
        <Text style={styles.appName}>SmartClinic</Text>
        <Text style={styles.tagline}>Mobile Clinic Management System</Text>
      </View>

      <View style={styles.middleSection}>
        <View style={styles.featureRow}>
          <View style={styles.featureItem}>
            <View style={[styles.featureDot, { backgroundColor: AppColors.primary }]} />
            <Text style={styles.featureText}>Book Appointments</Text>
          </View>
          <View style={styles.featureItem}>
            <View style={[styles.featureDot, { backgroundColor: AppColors.secondary }]} />
            <Text style={styles.featureText}>View Medical Records</Text>
          </View>
        </View>
        <View style={styles.featureRow}>
          <View style={styles.featureItem}>
            <View style={[styles.featureDot, { backgroundColor: AppColors.primary }]} />
            <Text style={styles.featureText}>Digital Prescriptions</Text>
          </View>
          <View style={styles.featureItem}>
            <View style={[styles.featureDot, { backgroundColor: AppColors.secondary }]} />
            <Text style={styles.featureText}>Secure Payments</Text>
          </View>
        </View>
      </View>

      <View style={styles.bottomSection}>
        <TouchableOpacity
          style={styles.getStartedBtn}
          onPress={() => router.push('/role-select')}
          activeOpacity={0.8}>
          <Text style={styles.getStartedText}>Get Started</Text>
        </TouchableOpacity>
        <Text style={styles.versionText}>Version 1.0.0</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.white,
  },
  topSection: {
    flex: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoContainer: {
    marginBottom: 20,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: AppColors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  logoIcon: {
    fontSize: 48,
    fontWeight: '700',
    color: AppColors.white,
  },
  appName: {
    fontSize: 36,
    fontWeight: '700',
    color: AppColors.primary,
    letterSpacing: 1,
  },
  tagline: {
    fontSize: 14,
    color: AppColors.textSecondary,
    marginTop: 8,
    letterSpacing: 0.5,
  },
  middleSection: {
    flex: 1,
    paddingHorizontal: 32,
    gap: 16,
    justifyContent: 'center',
  },
  featureRow: {
    flexDirection: 'row',
    gap: 16,
  },
  featureItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AppColors.surface,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  featureDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  featureText: {
    fontSize: 12,
    color: AppColors.text,
    fontWeight: '500',
    flex: 1,
  },
  bottomSection: {
    paddingHorizontal: 32,
    paddingBottom: 24,
    alignItems: 'center',
    gap: 16,
  },
  getStartedBtn: {
    width: '100%',
    backgroundColor: AppColors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  getStartedText: {
    color: AppColors.white,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  versionText: {
    fontSize: 12,
    color: AppColors.textLight,
  },
});
