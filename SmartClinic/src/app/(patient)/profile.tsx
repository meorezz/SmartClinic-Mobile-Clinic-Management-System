import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, TextInput, Image, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import * as api from '@/services/api';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

interface EditData {
  full_name: string;
  phone_number: string;
  gender: string;
  date_of_birth: string;
  address: string;
}

export default function PatientProfile() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut, updateUser } = useAuth();
  const patient = user?.patient;

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [pictureDirty, setPictureDirty] = useState(false);
  const [localPicture, setLocalPicture] = useState<string | null>(null);

  const [editData, setEditData] = useState<EditData>({
    full_name: '',
    phone_number: '',
    gender: '',
    date_of_birth: '',
    address: '',
  });

  const currentPicture = localPicture ?? user?.profile_picture ?? null;

  // ── Enter / exit edit mode ────────────────────────────────────────────────
  const handleEdit = () => {
    setEditData({
      full_name: patient?.full_name || '',
      phone_number: user?.phone_number || '',
      gender: patient?.gender || '',
      date_of_birth: patient?.date_of_birth || '',
      address: patient?.address || '',
    });
    setLocalPicture(null);
    setPictureDirty(false);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setLocalPicture(null);
    setPictureDirty(false);
  };

  // ── Pick profile picture ──────────────────────────────────────────────────
  const handlePickImage = async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const ImagePicker = require('expo-image-picker');
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please allow access to your photo library.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });
      if (!result.canceled && result.assets[0]?.base64) {
        setLocalPicture(`data:image/jpeg;base64,${result.assets[0].base64}`);
        setPictureDirty(true);
      }
    } catch {
      Alert.alert('Not available', 'Image picker requires a development build. Run: npx expo run:android');
    }
  };

  // ── Save ─────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!editData.full_name.trim()) {
      Alert.alert('Validation', 'Full name is required.');
      return;
    }
    setIsSaving(true);
    try {
      let updatedUser = await api.updateProfile({
        full_name: editData.full_name.trim(),
        phone_number: editData.phone_number.trim(),
        gender: editData.gender.trim(),
        date_of_birth: editData.date_of_birth.trim(),
        address: editData.address.trim(),
      });

      if (pictureDirty && localPicture) {
        updatedUser = await api.uploadProfilePicture(localPicture);
      }

      updateUser(updatedUser);
      setIsEditing(false);
      setLocalPicture(null);
      setPictureDirty(false);
      Alert.alert('Success', 'Profile updated successfully.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update profile.';
      Alert.alert('Error', msg);
    } finally {
      setIsSaving(false);
    }
  };

  // ── Sign out ──────────────────────────────────────────────────────────────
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

  // ── Profile rows definition ───────────────────────────────────────────────
  const viewItems: { icon: IconName; label: string; value: string; bg: string; color: string }[] = [
    { icon: 'account-outline',      label: 'Full Name',     value: patient?.full_name || '-',          bg: '#E6E3FA', color: '#1E0E62' },
    { icon: 'email-outline',        label: 'Email',         value: user?.email || '-',                 bg: '#E0F0FF', color: '#1E6FFF' },
    { icon: 'phone-outline',        label: 'Phone',         value: user?.phone_number || '-',          bg: '#DFF6E8', color: '#06A357' },
    { icon: 'calendar-outline',     label: 'Date of Birth', value: patient?.date_of_birth || '-',      bg: '#FFF4DC', color: '#C7891A' },
    { icon: 'gender-male-female',   label: 'Gender',        value: patient?.gender || '-',             bg: '#FFE5E5', color: '#E53935' },
    { icon: 'map-marker-outline',   label: 'Address',       value: patient?.address || 'Not provided', bg: '#E6E3FA', color: '#1E0E62' },
  ];

  const editFields: {
    key: keyof EditData | 'email';
    icon: IconName; label: string; placeholder: string;
    bg: string; color: string; editable: boolean;
    keyboard?: 'default' | 'phone-pad' | 'email-address';
  }[] = [
    { key: 'full_name',     icon: 'account-outline',    label: 'Full Name',     placeholder: 'Enter full name',      bg: '#E6E3FA', color: '#1E0E62', editable: true },
    { key: 'email',         icon: 'email-outline',      label: 'Email',         placeholder: user?.email || '-',     bg: '#E0F0FF', color: '#1E6FFF', editable: false, keyboard: 'email-address' },
    { key: 'phone_number',  icon: 'phone-outline',      label: 'Phone',         placeholder: 'Enter phone number',   bg: '#DFF6E8', color: '#06A357', editable: true,  keyboard: 'phone-pad' },
    { key: 'date_of_birth', icon: 'calendar-outline',   label: 'Date of Birth', placeholder: 'YYYY-MM-DD',           bg: '#FFF4DC', color: '#C7891A', editable: true },
    { key: 'gender',        icon: 'gender-male-female', label: 'Gender',        placeholder: 'Male / Female / Other', bg: '#FFE5E5', color: '#E53935', editable: true },
    { key: 'address',       icon: 'map-marker-outline', label: 'Address',       placeholder: 'Enter address',        bg: '#E6E3FA', color: '#1E0E62', editable: true },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* ── Header ── */}
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>My Profile</Text>
        {isEditing ? (
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.headerBtn} onPress={handleCancel} activeOpacity={0.7} disabled={isSaving}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.headerBtn, styles.saveBtn]} onPress={handleSave} activeOpacity={0.7} disabled={isSaving}>
              {isSaving
                ? <ActivityIndicator size="small" color={AppColors.white} />
                : <Text style={styles.saveText}>Save</Text>
              }
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.headerBtn} onPress={handleEdit} activeOpacity={0.7}>
            <MaterialCommunityIcons name="pencil-outline" size={20} color={AppColors.primary} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}>
        {/* ── Hero card ── */}
        <View style={styles.heroCard}>
          <View style={styles.heroCircleLg} />
          <View style={styles.heroCircleSm} />

          <TouchableOpacity
            style={styles.avatarRing}
            onPress={isEditing ? handlePickImage : undefined}
            activeOpacity={isEditing ? 0.7 : 1}
          >
            <View style={styles.avatar}>
              {currentPicture ? (
                <Image source={{ uri: currentPicture }} style={styles.avatarImage} />
              ) : (
                <MaterialCommunityIcons name="account" size={42} color={AppColors.primary} />
              )}
            </View>
            {isEditing && (
              <View style={styles.cameraOverlay}>
                <MaterialCommunityIcons name="camera" size={18} color={AppColors.white} />
              </View>
            )}
          </TouchableOpacity>

          <Text style={styles.avatarName}>{patient?.full_name || user?.username}</Text>
          <View style={styles.roleChip}>
            <View style={styles.roleChipDot} />
            <Text style={styles.roleChipText}>Patient</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>Account Details</Text>

        {/* ── View mode ── */}
        {!isEditing && (
          <View style={styles.card}>
            {viewItems.map((item, idx) => (
              <View key={item.label} style={[styles.profileRow, idx < viewItems.length - 1 && styles.profileRowBorder]}>
                <View style={[styles.profileIcon, { backgroundColor: item.bg }]}>
                  <MaterialCommunityIcons name={item.icon} size={18} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileLabel}>{item.label}</Text>
                  <Text style={styles.profileValue} numberOfLines={2}>{item.value}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* ── Edit mode ── */}
        {isEditing && (
          <View style={styles.card}>
            {editFields.map((field, idx) => (
              <View key={field.key} style={[styles.profileRow, idx < editFields.length - 1 && styles.profileRowBorder]}>
                <View style={[styles.profileIcon, { backgroundColor: field.bg }]}>
                  <MaterialCommunityIcons name={field.icon} size={18} color={field.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileLabel}>{field.label}</Text>
                  {field.editable ? (
                    <TextInput
                      style={styles.profileInput}
                      value={editData[field.key as keyof EditData]}
                      onChangeText={(t) => setEditData((prev) => ({ ...prev, [field.key]: t }))}
                      placeholder={field.placeholder}
                      placeholderTextColor={AppColors.textSecondary}
                      keyboardType={field.keyboard ?? 'default'}
                      editable={!isSaving}
                    />
                  ) : (
                    <Text style={[styles.profileValue, styles.readonlyValue]}>{user?.email || '-'}</Text>
                  )}
                </View>
                {!field.editable && (
                  <MaterialCommunityIcons name="lock-outline" size={14} color={AppColors.textSecondary} />
                )}
              </View>
            ))}
          </View>
        )}

        {!isEditing && (
          <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut} activeOpacity={0.85}>
            <MaterialCommunityIcons name="logout" size={20} color={AppColors.error} />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  headerBar: {
    paddingHorizontal: 20, paddingVertical: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: AppColors.text, letterSpacing: -0.3 },
  headerActions: { flexDirection: 'row', gap: 8 },
  headerBtn: {
    height: 40, borderRadius: 20,
    paddingHorizontal: 14,
    backgroundColor: AppColors.surface,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: AppColors.border,
  },
  saveBtn: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  cancelText: { fontSize: 14, fontWeight: '700', color: AppColors.text },
  saveText: { fontSize: 14, fontWeight: '700', color: AppColors.white },
  heroCard: {
    backgroundColor: AppColors.primary,
    borderRadius: 24, padding: 24,
    alignItems: 'center', marginBottom: 24,
    overflow: 'hidden',
  },
  heroCircleLg: { position: 'absolute', right: -50, top: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.06)' },
  heroCircleSm: { position: 'absolute', left: -30, bottom: -30, width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(255,203,69,0.10)' },
  avatarRing: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 84, height: 84, borderRadius: 42,
    backgroundColor: AppColors.white,
    alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: 84, height: 84, borderRadius: 42 },
  cameraOverlay: {
    position: 'absolute', bottom: 0, right: 0,
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: AppColors.primary,
    borderWidth: 2, borderColor: AppColors.white,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarName: { fontSize: 19, fontWeight: '800', color: AppColors.white, letterSpacing: -0.2 },
  roleChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12, paddingVertical: 5,
    borderRadius: 999, marginTop: 8,
  },
  roleChipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: AppColors.secondary },
  roleChipText: { fontSize: 12, fontWeight: '700', color: AppColors.white, letterSpacing: 0.5 },
  sectionLabel: {
    fontSize: 13, fontWeight: '700', color: AppColors.textSecondary,
    letterSpacing: 0.5, textTransform: 'uppercase',
    marginBottom: 10, marginLeft: 4,
  },
  card: {
    backgroundColor: AppColors.white, borderRadius: 18,
    paddingHorizontal: 4, borderWidth: 1, borderColor: AppColors.border,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 14 },
  profileRowBorder: { borderBottomWidth: 1, borderBottomColor: AppColors.border },
  profileIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  profileLabel: { fontSize: 11, color: AppColors.textSecondary, fontWeight: '600', letterSpacing: 0.3, textTransform: 'uppercase' },
  profileValue: { fontSize: 14, fontWeight: '700', color: AppColors.text, marginTop: 3 },
  readonlyValue: { color: AppColors.textSecondary },
  profileInput: {
    fontSize: 14, fontWeight: '700', color: AppColors.text,
    marginTop: 3, padding: 0,
    borderBottomWidth: 1, borderBottomColor: AppColors.primary,
  },
  signOutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 24, paddingVertical: 14, borderRadius: 999,
    borderWidth: 1.5, borderColor: AppColors.error,
    backgroundColor: AppColors.white,
  },
  signOutText: { fontSize: 15, fontWeight: '700', color: AppColors.error },
});
