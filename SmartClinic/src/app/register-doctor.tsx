import { MaterialCommunityIcons } from '@expo/vector-icons';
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

const SPECIALIZATIONS = [
  'General Practice',
  'Cardiology',
  'Dermatology',
  'Endocrinology',
  'Gastroenterology',
  'Neurology',
  'Obstetrics & Gynecology',
  'Ophthalmology',
  'Orthopedics',
  'Pediatrics',
  'Psychiatry',
  'Pulmonology',
  'Radiology',
  'Surgery',
  'Urology',
  'Other',
];

export default function RegisterDoctorScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signUp } = useAuth();

  const [step, setStep] = useState(1); // 1 = personal, 2 = professional, 3 = credentials
  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone_number: '',
    specialization: '',
    license_number: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [customSpecialization, setCustomSpecialization] = useState('');

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const validateStep1 = () => {
    const { full_name, username, email, phone_number } = form;
    if (!full_name.trim() || !username.trim() || !email.trim() || !phone_number.trim()) {
      Alert.alert('Missing Fields', 'Please fill in all personal information fields.');
      return false;
    }
    if (!email.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    const { specialization, license_number } = form;
    if (!specialization.trim()) {
      Alert.alert('Missing Fields', 'Please select a specialization.');
      return false;
    }
    if (specialization === 'Other' && !customSpecialization.trim()) {
      Alert.alert('Missing Fields', 'Please enter your specialization.');
      return false;
    }
    if (!license_number.trim()) {
      Alert.alert('Missing Fields', 'Please enter your medical license number.');
      return false;
    }
    return true;
  };

  const handleRegister = async () => {
    const { password, confirmPassword } = form;
    if (!password || !confirmPassword) {
      Alert.alert('Missing Fields', 'Please enter and confirm your password.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await signUp({
        full_name: form.full_name.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        phone_number: form.phone_number.trim(),
        specialization: form.specialization === 'Other' ? customSpecialization.trim() : form.specialization,
        license_number: form.license_number.trim(),
        password: form.password,
        role: 'Doctor',
      });
      Alert.alert(
        'Registration Successful',
        'Your doctor account has been created. Please sign in.',
        [{ text: 'Sign In', onPress: () => router.back() }]
      );
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const goNext = () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) setStep(3);
  };

  const goBack = () => {
    if (step > 1) setStep(step - 1);
    else router.back();
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={[styles.container, { paddingTop: insets.top + 20 }]}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.backBtn} onPress={goBack} activeOpacity={0.7}>
          <MaterialCommunityIcons name="chevron-left" size={22} color={AppColors.primary} />
        </TouchableOpacity>

        <View style={styles.header}>
          <View style={styles.roleChip}>
            <MaterialCommunityIcons name="medical-bag" size={14} color={AppColors.primary} />
            <Text style={styles.roleChipText}>Doctor Registration</Text>
          </View>
          <Text style={styles.title}>
            {step === 1 ? 'Personal Info' : step === 2 ? 'Professional Details' : 'Set Password'}
          </Text>
          <Text style={styles.subtitle}>
            {step === 1
              ? 'Enter your personal information to get started'
              : step === 2
              ? 'Add your medical credentials and specialization'
              : 'Create a secure password for your account'}
          </Text>
        </View>

        {/* Step indicator */}
        <View style={styles.stepRow}>
          {[1, 2, 3].map((s) => (
            <View key={s} style={styles.stepItemRow}>
              <View style={[styles.stepDot, s <= step && styles.stepDotActive]}>
                {s < step ? (
                  <MaterialCommunityIcons name="check" size={12} color={AppColors.white} />
                ) : (
                  <Text style={[styles.stepDotText, s <= step && styles.stepDotTextActive]}>
                    {s}
                  </Text>
                )}
              </View>
              <Text style={[styles.stepLabel, s <= step && styles.stepLabelActive]}>
                {s === 1 ? 'Personal' : s === 2 ? 'Professional' : 'Password'}
              </Text>
              {s < 3 && (
                <View style={[styles.stepLine, s < step && styles.stepLineActive]} />
              )}
            </View>
          ))}
        </View>

        <View style={styles.form}>
          {/* ── Step 1: Personal Info ── */}
          {step === 1 && (
            <>
              <InputField
                label="Full Name *"
                icon="account-outline"
                placeholder="Dr. John Doe"
                value={form.full_name}
                onChangeText={(v) => updateField('full_name', v)}
              />
              <InputField
                label="Username *"
                icon="at"
                placeholder="Choose a username"
                value={form.username}
                onChangeText={(v) => updateField('username', v)}
                autoCapitalize="none"
              />
              <InputField
                label="Email *"
                icon="email-outline"
                placeholder="doctor@clinic.com"
                value={form.email}
                onChangeText={(v) => updateField('email', v)}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <InputField
                label="Phone Number *"
                icon="phone-outline"
                placeholder="e.g., 0123456789"
                value={form.phone_number}
                onChangeText={(v) => updateField('phone_number', v)}
                keyboardType="phone-pad"
              />

              <TouchableOpacity style={styles.nextBtn} onPress={goNext}>
                <Text style={styles.nextBtnText}>Continue</Text>
                <MaterialCommunityIcons name="arrow-right" size={18} color={AppColors.white} />
              </TouchableOpacity>
            </>
          )}

          {/* ── Step 2: Professional Details ── */}
          {step === 2 && (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Specialization *</Text>
                <ScrollView
                  horizontal={false}
                  style={styles.specScrollContainer}
                  nestedScrollEnabled>
                  <View style={styles.specGrid}>
                    {SPECIALIZATIONS.map((spec) => (
                      <TouchableOpacity
                        key={spec}
                        style={[
                          styles.specChip,
                          form.specialization === spec && styles.specChipActive,
                        ]}
                        onPress={() => updateField('specialization', spec)}>
                        <Text
                          style={[
                            styles.specChipText,
                            form.specialization === spec && styles.specChipTextActive,
                          ]}>
                          {spec}
                        </Text>
                        {form.specialization === spec && (
                          <MaterialCommunityIcons name="check" size={14} color={AppColors.white} />
                        )}
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
                {form.specialization === 'Other' && (
                  <View style={styles.customSpecWrapper}>
                    <TextInput
                      style={styles.customSpecInput}
                      placeholder="Enter your specialization"
                      placeholderTextColor={AppColors.textLight}
                      value={customSpecialization}
                      onChangeText={setCustomSpecialization}
                      autoCapitalize="words"
                    />
                  </View>
                )}
              </View>

              <InputField
                label="Medical License Number *"
                icon="file-document-outline"
                placeholder="e.g., MMC-12345"
                value={form.license_number}
                onChangeText={(v) => updateField('license_number', v)}
                autoCapitalize="characters"
              />

              <TouchableOpacity style={styles.nextBtn} onPress={goNext}>
                <Text style={styles.nextBtnText}>Continue</Text>
                <MaterialCommunityIcons name="arrow-right" size={18} color={AppColors.white} />
              </TouchableOpacity>
            </>
          )}

          {/* ── Step 3: Password ── */}
          {step === 3 && (
            <>
              {/* Summary card */}
              <View style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>Account Summary</Text>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Name</Text>
                  <Text style={styles.summaryValue}>{form.full_name}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Email</Text>
                  <Text style={styles.summaryValue}>{form.email}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Specialization</Text>
                  <Text style={styles.summaryValue}>{form.specialization}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>License</Text>
                  <Text style={styles.summaryValue}>{form.license_number}</Text>
                </View>
              </View>

              <InputField
                label="Password *"
                icon="lock-closed-outline"
                placeholder="Min 6 characters"
                value={form.password}
                onChangeText={(v) => updateField('password', v)}
                secureTextEntry={!showPassword}
                rightIcon={
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                    <MaterialCommunityIcons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={AppColors.textLight}
                    />
                  </TouchableOpacity>
                }
              />
              <InputField
                label="Confirm Password *"
                icon="lock-closed-outline"
                placeholder="Re-enter password"
                value={form.confirmPassword}
                onChangeText={(v) => updateField('confirmPassword', v)}
                secureTextEntry
              />

              <TouchableOpacity
                style={[styles.registerBtn, loading && styles.registerBtnDisabled]}
                onPress={handleRegister}
                disabled={loading}
                activeOpacity={0.8}>
                {loading ? (
                  <ActivityIndicator color={AppColors.white} />
                ) : (
                  <>
                    <MaterialCommunityIcons name="check-circle" size={20} color={AppColors.white} />
                    <Text style={styles.registerBtnText}>Create Doctor Account</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}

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
  label,
  icon,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  rightIcon,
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
        <MaterialCommunityIcons name={icon} size={20} color={AppColors.textLight} />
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
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
    paddingHorizontal: 24,
  },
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
  header: {
    marginTop: 20,
    marginBottom: 24,
  },
  roleChip: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.primary,
    letterSpacing: 0.3,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: AppColors.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    color: AppColors.textSecondary,
    marginTop: 8,
    lineHeight: 22,
  },

  // Steps
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  stepItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: AppColors.surface,
    borderWidth: 1.5,
    borderColor: AppColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: {
    backgroundColor: AppColors.primary,
    borderColor: AppColors.primary,
  },
  stepDotText: { fontSize: 12, fontWeight: '700', color: AppColors.textLight },
  stepDotTextActive: { color: AppColors.white },
  stepLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: AppColors.textLight,
    marginLeft: 4,
  },
  stepLabelActive: { color: AppColors.primary },
  stepLine: {
    width: 30,
    height: 2,
    backgroundColor: AppColors.border,
    marginHorizontal: 6,
  },
  stepLineActive: { backgroundColor: AppColors.primary },

  // Form
  form: {
    gap: 18,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
  },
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
  input: {
    flex: 1,
    fontSize: 15,
    color: AppColors.text,
  },

  // Specialization grid
  specScrollContainer: {
    maxHeight: 220,
  },
  specGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  specChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: AppColors.white,
    borderWidth: 1.5,
    borderColor: AppColors.border,
  },
  specChipActive: {
    backgroundColor: AppColors.primary,
    borderColor: AppColors.primary,
  },
  specChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.text,
  },
  specChipTextActive: {
    color: AppColors.white,
  },
  customSpecWrapper: {
    marginTop: 12,
  },
  customSpecInput: {
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.primary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: AppColors.text,
  },

  // Summary card (step 3)
  summaryCard: {
    backgroundColor: AppColors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: AppColors.border,
    gap: 10,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 13,
    color: AppColors.textSecondary,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.text,
    maxWidth: '60%',
    textAlign: 'right',
  },

  // Buttons
  nextBtn: {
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
  nextBtnText: {
    color: AppColors.white,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  registerBtn: {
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
  registerBtnDisabled: {
    opacity: 0.7,
  },
  registerBtnText: {
    color: AppColors.white,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 12,
  },
  loginText: {
    fontSize: 14,
    color: AppColors.textSecondary,
  },
  loginLink: {
    fontSize: 14,
    fontWeight: '700',
    color: AppColors.primary,
  },
});
