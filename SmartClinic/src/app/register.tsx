import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CalendarPicker } from '@/components/CalendarPicker';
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

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signUp } = useAuth();

  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone_number: '',
    password: '',
    confirmPassword: '',
    date_of_birth: '',
    gender: 'Male',
    address: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleRegister = async () => {
    const { full_name, username, email, phone_number, password, confirmPassword, date_of_birth } = form;
    if (!full_name || !username || !email || !phone_number || !password || !date_of_birth) {
      Alert.alert('Error', 'Please fill in all required fields.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      await signUp({ ...form, role: 'Patient' });
      Alert.alert('Success', 'Account created successfully! Please sign in.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const genders = ['Male', 'Female', 'Other'];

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
            <MaterialCommunityIcons name="chevron-left" size={22} color={AppColors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.header}>
          <View style={styles.roleChip}>
            <View style={styles.roleChipDot} />
            <Text style={styles.roleChipText}>Patient</Text>
          </View>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Register as a new patient to start booking appointments</Text>
        </View>

        <View style={styles.form}>
          <InputField label="Full Name *" icon="account-outline" placeholder="Enter your full name"
            value={form.full_name} onChangeText={(v) => updateField('full_name', v)} />
          <InputField label="Username *" icon="at" placeholder="Choose a username"
            value={form.username} onChangeText={(v) => updateField('username', v)} autoCapitalize="none" />
          <InputField label="Email *" icon="email-outline" placeholder="Enter your email"
            value={form.email} onChangeText={(v) => updateField('email', v)}
            keyboardType="email-address" autoCapitalize="none" />
          <InputField label="Phone Number *" icon="phone-outline" placeholder="e.g., 0123456789"
            value={form.phone_number} onChangeText={(v) => updateField('phone_number', v)}
            keyboardType="phone-pad" />
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Date of Birth *</Text>
            <CalendarPicker
              value={form.date_of_birth}
              onChange={(v) => updateField('date_of_birth', v)}
              placeholder="DD-MM-YYYY"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Gender *</Text>
            <View style={styles.genderRow}>
              {genders.map((g) => (
                <TouchableOpacity
                  key={g}
                  style={[styles.genderChip, form.gender === g && styles.genderChipActive]}
                  onPress={() => updateField('gender', g)}
                  activeOpacity={0.85}>
                  <Text style={[styles.genderChipText, form.gender === g && styles.genderChipTextActive]}>
                    {g}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <InputField label="Address" icon="map-marker-outline" placeholder="Enter your address"
            value={form.address} onChangeText={(v) => updateField('address', v)} />

          <InputField label="Password *" icon="lock-outline" placeholder="Min 6 characters"
            value={form.password} onChangeText={(v) => updateField('password', v)}
            secureTextEntry={!showPassword}
            rightIcon={
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                <MaterialCommunityIcons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={AppColors.textSecondary} />
              </TouchableOpacity>
            } />
          <InputField label="Confirm Password *" icon="lock-outline" placeholder="Re-enter password"
            value={form.confirmPassword} onChangeText={(v) => updateField('confirmPassword', v)} secureTextEntry />

          <TouchableOpacity
            style={[styles.registerBtn, loading && styles.registerBtnDisabled]}
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.85}>
            {loading ? (
              <ActivityIndicator color={AppColors.white} />
            ) : (
              <>
                <Text style={styles.registerBtnText}>Create Account</Text>
                <MaterialCommunityIcons name="arrow-right" size={18} color={AppColors.white} />
              </>
            )}
          </TouchableOpacity>

          <View style={styles.loginRow}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => router.back()}>
              <Text style={styles.loginLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function InputField({
  label, icon, placeholder, value, onChangeText, secureTextEntry, keyboardType, autoCapitalize, rightIcon,
}: {
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: any;
  autoCapitalize?: any;
  rightIcon?: React.ReactNode;
}) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputContainer}>
        <MaterialCommunityIcons name={icon} size={20} color={AppColors.primary} />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={AppColors.textLight}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
        />
        {rightIcon}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background, paddingHorizontal: 24 },
  topBar: { flexDirection: 'row', alignItems: 'center' },
  backBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: AppColors.surface,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: AppColors.border,
  },
  header: { marginTop: 20, marginBottom: 28 },
  roleChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: AppColors.surface,
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 999, marginBottom: 14,
    borderWidth: 1, borderColor: AppColors.border,
  },
  roleChipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: AppColors.secondary },
  roleChipText: { fontSize: 12, fontWeight: '700', color: AppColors.primary, letterSpacing: 0.3 },
  title: { fontSize: 30, fontWeight: '800', color: AppColors.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: AppColors.textSecondary, marginTop: 8, lineHeight: 20 },
  form: { gap: 16 },
  inputGroup: { gap: 8 },
  label: { fontSize: 13, fontWeight: '700', color: AppColors.text },
  inputContainer: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: AppColors.white,
    borderRadius: 16,
    paddingHorizontal: 16, paddingVertical: 14,
    gap: 12,
    borderWidth: 1.5, borderColor: AppColors.border,
  },
  input: { flex: 1, fontSize: 15, color: AppColors.text, padding: 0 },
  genderRow: { flexDirection: 'row', gap: 10 },
  genderChip: {
    flex: 1, paddingVertical: 13, borderRadius: 999,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    borderWidth: 1.5, borderColor: AppColors.border,
  },
  genderChipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  genderChipText: { fontSize: 14, fontWeight: '700', color: AppColors.textSecondary },
  genderChipTextActive: { color: AppColors.white },
  registerBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: AppColors.primary,
    paddingVertical: 16, borderRadius: 999, marginTop: 12,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25, shadowRadius: 12, elevation: 6,
  },
  registerBtnDisabled: { opacity: 0.7 },
  registerBtnText: { color: AppColors.white, fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
  loginRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 12 },
  loginText: { fontSize: 14, color: AppColors.textSecondary },
  loginLink: { fontSize: 14, fontWeight: '700', color: AppColors.primary },
});
