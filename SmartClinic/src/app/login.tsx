import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signIn, selectedRole } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Error', 'Please enter both username and password.');
      return;
    }
    setLoading(true);
    try {
      await signIn(username.trim(), password, selectedRole ?? undefined);
      if (selectedRole === 'Patient') router.replace('/(patient)');
      else if (selectedRole === 'Doctor') router.replace('/(doctor)');
      else if (selectedRole === 'Staff') router.replace('/(staff)');
    } catch (err: any) {
      Alert.alert('Login Failed', err.message || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const roleLabel = selectedRole === 'Staff' ? 'Clinic Staff' : selectedRole ?? 'User';

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: AppColors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={[styles.container, { paddingTop: insets.top + 12 }]}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled">
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
            <Ionicons name="chevron-back" size={22} color={AppColors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroCircleLg} />
          <View style={styles.heroCircleSm} />
          <View style={styles.heroIconWrap}>
            <Ionicons name="medkit" size={48} color={AppColors.primary} />
          </View>
        </View>

        <View style={styles.header}>
          <View style={styles.roleChip}>
            <View style={styles.roleChipDot} />
            <Text style={styles.roleChipText}>{roleLabel}</Text>
          </View>
          <Text style={styles.title}>Welcome Back!</Text>
          <Text style={styles.subtitle}>
            Sign in to your {roleLabel.toLowerCase()} account to continue
          </Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Username</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="person-outline" size={20} color={AppColors.primary} />
              <TextInput
                style={styles.input}
                placeholder="Enter your username"
                placeholderTextColor={AppColors.textLight}
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={20} color={AppColors.primary} />
              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                placeholderTextColor={AppColors.textLight}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={AppColors.textSecondary}
                />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.loginBtn, loading && styles.loginBtnDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}>
            {loading ? (
              <ActivityIndicator color={AppColors.white} />
            ) : (
              <>
                <Text style={styles.loginBtnText}>Sign In</Text>
                <Ionicons name="arrow-forward" size={18} color={AppColors.white} />
              </>
            )}
          </TouchableOpacity>

          {(selectedRole === 'Patient' || selectedRole === 'Doctor' || selectedRole === 'Staff') && (
            <View style={styles.registerRow}>
              <Text style={styles.registerText}>Don't have an account? </Text>
              <TouchableOpacity
                onPress={() =>
                  router.push(
                    selectedRole === 'Doctor'
                      ? '/register-doctor'
                      : selectedRole === 'Staff'
                      ? '/register-staff'
                      : '/register'
                  )
                }>
                <Text style={styles.registerLink}>Register</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
  hero: {
    height: 160,
    marginTop: 18,
    borderRadius: 24,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroCircleLg: {
    position: 'absolute',
    left: -30,
    top: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(30,14,98,0.08)',
  },
  heroCircleSm: {
    position: 'absolute',
    right: -20,
    bottom: -20,
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,203,69,0.18)',
  },
  heroIconWrap: {
    width: 88,
    height: 88,
    borderRadius: 28,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  header: { marginTop: 24, marginBottom: 28 },
  roleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: AppColors.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  roleChipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: AppColors.secondary },
  roleChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.primary,
    letterSpacing: 0.3,
  },
  title: { fontSize: 30, fontWeight: '800', color: AppColors.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: AppColors.textSecondary, marginTop: 8, lineHeight: 20 },
  form: { gap: 18 },
  inputGroup: { gap: 8 },
  label: { fontSize: 13, fontWeight: '700', color: AppColors.text },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.white,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    borderWidth: 1.5,
    borderColor: AppColors.border,
  },
  input: { flex: 1, fontSize: 15, color: AppColors.text, padding: 0 },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppColors.primary,
    paddingVertical: 16,
    borderRadius: 999,
    marginTop: 12,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  loginBtnDisabled: { opacity: 0.7 },
  loginBtnText: {
    color: AppColors.white,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  registerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 12 },
  registerText: { fontSize: 14, color: AppColors.textSecondary },
  registerLink: { fontSize: 14, fontWeight: '700', color: AppColors.primary },
});
