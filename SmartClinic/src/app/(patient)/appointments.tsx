import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { StatusBadge } from '@/components/StatusBadge';
import * as api from '@/services/api';
import type { Appointment, Doctor } from '@/types';

export default function PatientAppointments() {
  const insets = useSafeAreaInsets();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [showBooking, setShowBooking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

  // Booking form
  const [selectedDoctor, setSelectedDoctor] = useState<number | null>(null);
  const [date, setDate] = useState('');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [appts, docs] = await Promise.all([api.getAppointments(), api.getDoctors()]);
      setAppointments(appts);
      setDoctors(docs);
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

  const upcoming = appointments.filter(
    (a) => a.status === 'Pending' || a.status === 'Confirmed'
  );
  const past = appointments.filter(
    (a) => a.status === 'Completed' || a.status === 'Cancelled'
  );
  const displayed = tab === 'upcoming' ? upcoming : past;

  const fetchSlots = async () => {
    if (!selectedDoctor || !date) {
      Alert.alert('Error', 'Please select a doctor and enter a date.');
      return;
    }
    setLoadingSlots(true);
    try {
      const slots = await api.getAvailableSlots(selectedDoctor, date);
      setAvailableSlots(slots);
      setSelectedSlot(null);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleBook = async () => {
    if (!selectedDoctor || !date || !selectedSlot) {
      Alert.alert('Error', 'Please complete all booking fields.');
      return;
    }
    setLoading(true);
    try {
      await api.bookAppointment({
        doctor_id: selectedDoctor,
        appointment_date: date,
        appointment_time: selectedSlot,
        reason: reason || undefined,
      });
      Alert.alert('Success', 'Appointment booked successfully!');
      setShowBooking(false);
      resetForm();
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (id: number) => {
    Alert.alert('Cancel Appointment', 'Are you sure you want to cancel?', [
      { text: 'No' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.cancelAppointment(id);
            loadData();
          } catch (err: any) {
            Alert.alert('Error', err.message);
          }
        },
      },
    ]);
  };

  const resetForm = () => {
    setSelectedDoctor(null);
    setDate('');
    setAvailableSlots([]);
    setSelectedSlot(null);
    setReason('');
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Appointments</Text>
        <TouchableOpacity
          style={styles.bookBtn}
          onPress={() => setShowBooking(true)}>
          <Ionicons name="add" size={20} color={AppColors.white} />
          <Text style={styles.bookBtnText}>Book</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {(['upcoming', 'past'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'upcoming' ? `Upcoming (${upcoming.length})` : `Past (${past.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />}>
        {displayed.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyText}>
              No {tab === 'upcoming' ? 'upcoming' : 'past'} appointments
            </Text>
          </View>
        ) : (
          displayed.map((apt) => (
            <View key={apt.appointment_id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIconBg}>
                  <Ionicons name="person" size={20} color={AppColors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardDoctor}>
                    Dr. {apt.doctor?.full_name || `Doctor #${apt.doctor_id}`}
                  </Text>
                  {apt.doctor?.specialization && (
                    <Text style={styles.cardSpecialization}>{apt.doctor.specialization}</Text>
                  )}
                </View>
                <StatusBadge status={apt.status} />
              </View>

              <View style={styles.cardDetails}>
                <View style={styles.detailRow}>
                  <Ionicons name="calendar-outline" size={16} color={AppColors.textSecondary} />
                  <Text style={styles.detailText}>{apt.appointment_date}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Ionicons name="time-outline" size={16} color={AppColors.textSecondary} />
                  <Text style={styles.detailText}>{apt.appointment_time}</Text>
                </View>
              </View>

              {apt.reason && (
                <Text style={styles.cardReason}>Reason: {apt.reason}</Text>
              )}

              {(apt.status === 'Pending' || apt.status === 'Confirmed') && (
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => handleCancel(apt.appointment_id)}>
                  <Text style={styles.cancelBtnText}>Cancel Appointment</Text>
                </TouchableOpacity>
              )}
            </View>
          ))
        )}
      </ScrollView>

      {/* Booking Modal */}
      <Modal visible={showBooking} animationType="slide" presentationStyle="pageSheet">
        <ScrollView
          style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled">
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Book Appointment</Text>
            <TouchableOpacity onPress={() => { setShowBooking(false); resetForm(); }}>
              <Ionicons name="close" size={24} color={AppColors.text} />
            </TouchableOpacity>
          </View>

          <Text style={styles.fieldLabel}>Select Doctor</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.doctorScroll}>
            {doctors.map((doc) => (
              <TouchableOpacity
                key={doc.doctor_id}
                style={[
                  styles.doctorChip,
                  selectedDoctor === doc.doctor_id && styles.doctorChipActive,
                ]}
                onPress={() => setSelectedDoctor(doc.doctor_id)}>
                <Text
                  style={[
                    styles.doctorChipName,
                    selectedDoctor === doc.doctor_id && styles.doctorChipNameActive,
                  ]}>
                  Dr. {doc.full_name}
                </Text>
                <Text
                  style={[
                    styles.doctorChipSpec,
                    selectedDoctor === doc.doctor_id && styles.doctorChipSpecActive,
                  ]}>
                  {doc.specialization}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.fieldLabel}>Appointment Date</Text>
          <View style={styles.dateRow}>
            <TextInput
              style={styles.dateInput}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={AppColors.textLight}
              value={date}
              onChangeText={setDate}
            />
            <TouchableOpacity style={styles.searchSlotsBtn} onPress={fetchSlots}>
              {loadingSlots ? (
                <ActivityIndicator color={AppColors.white} size="small" />
              ) : (
                <Text style={styles.searchSlotsBtnText}>Find Slots</Text>
              )}
            </TouchableOpacity>
          </View>

          {availableSlots.length > 0 && (
            <>
              <Text style={styles.fieldLabel}>Available Time Slots</Text>
              <View style={styles.slotsGrid}>
                {availableSlots.map((slot) => (
                  <TouchableOpacity
                    key={slot}
                    style={[
                      styles.slotChip,
                      selectedSlot === slot && styles.slotChipActive,
                    ]}
                    onPress={() => setSelectedSlot(slot)}>
                    <Text
                      style={[
                        styles.slotText,
                        selectedSlot === slot && styles.slotTextActive,
                      ]}>
                      {slot}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <Text style={styles.fieldLabel}>Reason (Optional)</Text>
          <TextInput
            style={styles.reasonInput}
            placeholder="Describe your symptoms or reason"
            placeholderTextColor={AppColors.textLight}
            value={reason}
            onChangeText={setReason}
            multiline
            numberOfLines={3}
          />

          <TouchableOpacity
            style={[styles.confirmBtn, loading && { opacity: 0.7 }]}
            onPress={handleBook}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color={AppColors.white} />
            ) : (
              <Text style={styles.confirmBtnText}>Confirm Booking</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: AppColors.white,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  bookBtnText: { color: AppColors.white, fontSize: 14, fontWeight: '600' },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: AppColors.white,
    gap: 10,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
  },
  tabActive: { backgroundColor: AppColors.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: AppColors.textSecondary },
  tabTextActive: { color: AppColors.white },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyText: { fontSize: 15, color: AppColors.textSecondary },
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardIconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardDoctor: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  cardSpecialization: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  cardDetails: {
    flexDirection: 'row',
    gap: 20,
    marginTop: 12,
    paddingLeft: 52,
  },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailText: { fontSize: 13, color: AppColors.textSecondary },
  cardReason: {
    fontSize: 13,
    color: AppColors.textSecondary,
    marginTop: 8,
    paddingLeft: 52,
    fontStyle: 'italic',
  },
  cancelBtn: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: AppColors.error,
    alignItems: 'center',
  },
  cancelBtnText: { color: AppColors.error, fontSize: 14, fontWeight: '600' },

  // Modal
  modalContainer: { flex: 1, backgroundColor: AppColors.white, paddingHorizontal: 20 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
    marginTop: 20,
    marginBottom: 10,
  },
  doctorScroll: { flexGrow: 0 },
  doctorChip: {
    backgroundColor: AppColors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    marginRight: 10,
    borderWidth: 1.5,
    borderColor: AppColors.border,
    minWidth: 140,
  },
  doctorChipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  doctorChipName: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  doctorChipNameActive: { color: AppColors.white },
  doctorChipSpec: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  doctorChipSpecActive: { color: AppColors.primaryLight },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateInput: {
    flex: 1,
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: AppColors.text,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  searchSlotsBtn: {
    backgroundColor: AppColors.secondary,
    paddingHorizontal: 18,
    borderRadius: 14,
    justifyContent: 'center',
  },
  searchSlotsBtnText: { color: AppColors.white, fontSize: 14, fontWeight: '600' },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slotChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: AppColors.surface,
    borderWidth: 1.5,
    borderColor: AppColors.border,
  },
  slotChipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  slotText: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  slotTextActive: { color: AppColors.white },
  reasonInput: {
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: AppColors.text,
    borderWidth: 1,
    borderColor: AppColors.border,
    textAlignVertical: 'top',
    minHeight: 80,
  },
  confirmBtn: {
    backgroundColor: AppColors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  confirmBtnText: { color: AppColors.white, fontSize: 17, fontWeight: '700' },
});
