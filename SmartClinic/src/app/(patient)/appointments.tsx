import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CalendarPicker } from '@/components/CalendarPicker';
import React, { useCallback, useState, useMemo, useEffect } from 'react';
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
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { StatusBadge } from '@/components/StatusBadge';
import * as api from '@/services/api';
import type { Appointment, Doctor } from '@/types';

// ── Helpers ──────────────────────────────────────────────
function generateNextDays(count: number): { label: string; value: string; day: string; weekday: string }[] {
  const days: { label: string; value: string; day: string; weekday: string }[] = [];
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (let i = 1; i <= count; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    // Skip Sundays
    if (d.getDay() === 0) {
      count++;
      continue;
    }
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    days.push({
      label: `${months[d.getMonth()]} ${d.getDate()}`,
      value: `${yyyy}-${mm}-${dd}`,
      day: String(d.getDate()),
      weekday: weekdays[d.getDay()],
    });
  }
  return days;
}

function formatDisplayDate(dateStr: string): string {
  try {
    const d = new Date(dateStr + 'T00:00:00');
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return dateStr;
  }
}

export default function PatientAppointments() {
  const insets = useSafeAreaInsets();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorsLoadError, setDoctorsLoadError] = useState<string | null>(null);
  const [showBooking, setShowBooking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

  // Booking form state
  const [selectedDoctor, setSelectedDoctor] = useState<number | null>(null);
  const [date, setDate] = useState('');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Doctor search filter
  const [doctorSearch, setDoctorSearch] = useState('');

  // Booking flow step: 1 = pick doctor, 2 = pick date/slot, 3 = confirm
  const [bookingStep, setBookingStep] = useState(1);

  // Reschedule state
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleAppt, setRescheduleAppt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState<string[]>([]);
  const [rescheduleSelectedSlot, setRescheduleSelectedSlot] = useState<string | null>(null);
  const [loadingRescheduleSlots, setLoadingRescheduleSlots] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);

  const nextDays = useMemo(() => generateNextDays(14), []);

  const loadData = useCallback(async () => {
    // Load independently so one failing request doesn't hide the doctor list.
    try {
      const appts = await api.getAppointments();
      setAppointments(appts);
    } catch (err) {
      console.warn('Failed to load appointments', err);
    }

    try {
      const docs = await api.getDoctors();
      // Keep UI stable/predictable.
      setDoctorsLoadError(null);
      setDoctors([...docs].sort((a, b) => a.full_name.localeCompare(b.full_name)));
    } catch (err) {
      console.warn('Failed to load doctors', err);
      const message = err instanceof Error ? err.message : 'Failed to load doctors';
      setDoctorsLoadError(message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // Ensure doctor list is loaded when user opens the booking modal.
  useEffect(() => {
    if (showBooking && doctors.length === 0) {
      loadData();
    }
  }, [showBooking, doctors.length, loadData]);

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

  // ── Booking handlers ────────────────────────────────────
  const fetchSlots = async (doctorId: number, dateVal: string) => {
    if (!doctorId || !dateVal) return;
    setLoadingSlots(true);
    try {
      const slots = await api.getAvailableSlots(doctorId, dateVal);
      setAvailableSlots(slots);
      setSelectedSlot(null);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoadingSlots(false);
    }
  };

  const selectDate = (dateVal: string) => {
    setDate(dateVal);
    setSelectedSlot(null);
    if (selectedDoctor) {
      fetchSlots(selectedDoctor, dateVal);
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
    setBookingStep(1);
    setDoctorSearch('');
  };

  // ── Reschedule handlers ─────────────────────────────────
  const openReschedule = (appt: Appointment) => {
    setRescheduleAppt(appt);
    setRescheduleDate('');
    setRescheduleSlots([]);
    setRescheduleSelectedSlot(null);
    setShowReschedule(true);
  };

  const fetchRescheduleSlots = async (dateVal: string) => {
    if (!rescheduleAppt) return;
    setRescheduleDate(dateVal);
    setRescheduleSelectedSlot(null);
    setLoadingRescheduleSlots(true);
    try {
      const slots = await api.getAvailableSlots(rescheduleAppt.doctor_id, dateVal);
      setRescheduleSlots(slots);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoadingRescheduleSlots(false);
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleAppt || !rescheduleDate || !rescheduleSelectedSlot) {
      Alert.alert('Error', 'Please select a new date and time slot.');
      return;
    }
    setRescheduling(true);
    try {
      await api.updateAppointment(rescheduleAppt.appointment_id, {
        appointment_date: rescheduleDate,
        appointment_time: rescheduleSelectedSlot,
      });
      Alert.alert('Success', 'Appointment rescheduled successfully!');
      setShowReschedule(false);
      setRescheduleAppt(null);
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setRescheduling(false);
    }
  };

  // ── Filtered doctors list ────────────────────────────────
  const filteredDoctors = useMemo(() => {
    const q = doctorSearch.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (d) =>
        d.full_name.toLowerCase().includes(q) ||
        (d.specialization && d.specialization.toLowerCase().includes(q))
    );
  }, [doctors, doctorSearch]);

  // ── Selected doctor info for booking ────────────────────
  const selectedDoctorInfo = doctors.find((d) => d.doctor_id === selectedDoctor);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* ─── Header ─── */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Appointments</Text>
        <TouchableOpacity
          style={styles.bookBtn}
          onPress={() => setShowBooking(true)}>
          <MaterialCommunityIcons name="plus" size={20} color={AppColors.white} />
          <Text style={styles.bookBtnText}>Book</Text>
        </TouchableOpacity>
      </View>

      {/* ─── Tabs ─── */}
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

      {/* ─── Appointment List ─── */}
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />
        }>
        {displayed.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="calendar-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyText}>
              No {tab === 'upcoming' ? 'upcoming' : 'past'} appointments
            </Text>
            {tab === 'upcoming' && (
              <TouchableOpacity
                style={styles.emptyBookBtn}
                onPress={() => setShowBooking(true)}>
                <Text style={styles.emptyBookBtnText}>Book an Appointment</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          displayed.map((apt) => (
            <View key={apt.appointment_id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIconBg}>
                  <MaterialCommunityIcons name="account" size={20} color={AppColors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardDoctor}>
                    Dr. {apt.doctor?.full_name || apt.doctor_name || 'Doctor'}
                  </Text>
                  {apt.doctor?.specialization && (
                    <Text style={styles.cardSpecialization}>{apt.doctor.specialization}</Text>
                  )}
                </View>
                <StatusBadge status={apt.status} />
              </View>

              <View style={styles.cardDetails}>
                <View style={styles.detailRow}>
                  <MaterialCommunityIcons name="calendar-outline" size={16} color={AppColors.textSecondary} />
                  <Text style={styles.detailText}>{formatDisplayDate(apt.appointment_date)}</Text>
                </View>
                <View style={styles.detailRow}>
                  <MaterialCommunityIcons name="clock-outline" size={16} color={AppColors.textSecondary} />
                  <Text style={styles.detailText}>{apt.appointment_time}</Text>
                </View>
              </View>

              {apt.reason && (
                <Text style={styles.cardReason}>Reason: {apt.reason}</Text>
              )}

              {/* Action buttons for pending/confirmed */}
              {(apt.status === 'Pending' || apt.status === 'Confirmed') && (
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.rescheduleBtn}
                    onPress={() => openReschedule(apt)}>
                    <MaterialCommunityIcons name="swap-horizontal" size={16} color={AppColors.primary} />
                    <Text style={styles.rescheduleBtnText}>Reschedule</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => handleCancel(apt.appointment_id)}>
                    <MaterialCommunityIcons name="close-circle-outline" size={16} color={AppColors.error} />
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>

      {/* ─── Enhanced Booking Modal ─── */}
      <Modal visible={showBooking} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                if (bookingStep > 1) {
                  setBookingStep(bookingStep - 1);
                } else {
                  setShowBooking(false);
                  resetForm();
                }
              }}>
              <MaterialCommunityIcons
                name={bookingStep > 1 ? 'arrow-left' : 'close'}
                size={24}
                color={AppColors.text}
              />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {bookingStep === 1 ? 'Select Doctor' : bookingStep === 2 ? 'Pick Date & Time' : 'Confirm Booking'}
            </Text>
            <View style={{ width: 24 }} />
          </View>

          {/* Step indicator */}
          <View style={styles.stepRow}>
            {[1, 2, 3].map((s) => (
              <View key={s} style={styles.stepItemRow}>
                <View style={[styles.stepDot, s <= bookingStep && styles.stepDotActive]}>
                  {s < bookingStep ? (
                    <MaterialCommunityIcons name="check" size={12} color={AppColors.white} />
                  ) : (
                    <Text style={[styles.stepDotText, s <= bookingStep && styles.stepDotTextActive]}>
                      {s}
                    </Text>
                  )}
                </View>
                <Text style={[styles.stepLabel, s <= bookingStep && styles.stepLabelActive]}>
                  {s === 1 ? 'Doctor' : s === 2 ? 'Schedule' : 'Confirm'}
                </Text>
                {s < 3 && <View style={[styles.stepLine, s < bookingStep && styles.stepLineActive]} />}
              </View>
            ))}
          </View>

          <ScrollView
            contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 20 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>

            {/* ── Step 1: Select Doctor ── */}
            {bookingStep === 1 && (
              <>
                <Text style={styles.fieldLabel}>Choose a Doctor</Text>
                {/* Search bar */}
                <View style={styles.searchBar}>
                  <MaterialCommunityIcons name="magnify" size={18} color={AppColors.textLight} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search by name or specialization"
                    placeholderTextColor={AppColors.textLight}
                    value={doctorSearch}
                    onChangeText={setDoctorSearch}
                    returnKeyType="search"
                    clearButtonMode="while-editing"
                  />
                  {doctorSearch.length > 0 && (
                    <TouchableOpacity onPress={() => setDoctorSearch('')}>
                      <MaterialCommunityIcons name="close-circle" size={18} color={AppColors.textLight} />
                    </TouchableOpacity>
                  )}
                </View>
                {doctors.length === 0 ? (
                  <View style={styles.noSlotsMsg}>
                    <MaterialCommunityIcons name="information-outline" size={18} color={AppColors.textLight} />
                    <Text style={styles.noSlotsMsgText}>
                      {doctorsLoadError ? doctorsLoadError : 'No doctors found. Please try again later.'}
                    </Text>
                  </View>
                ) : filteredDoctors.length === 0 ? (
                  <View style={styles.noSlotsMsg}>
                    <MaterialCommunityIcons name="magnify" size={18} color={AppColors.textLight} />
                    <Text style={styles.noSlotsMsgText}>No doctors match your search.</Text>
                  </View>
                ) : (
                  filteredDoctors.map((doc) => (
                    <TouchableOpacity
                      key={doc.doctor_id}
                      style={[
                        styles.doctorCard,
                        selectedDoctor === doc.doctor_id && styles.doctorCardActive,
                      ]}
                      onPress={() => setSelectedDoctor(doc.doctor_id)}>
                      <View
                        style={[
                          styles.doctorAvatarBg,
                          selectedDoctor === doc.doctor_id && styles.doctorAvatarBgActive,
                        ]}>
                        <MaterialCommunityIcons
                          name="account"
                          size={22}
                          color={selectedDoctor === doc.doctor_id ? AppColors.white : AppColors.primary}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.doctorCardName,
                            selectedDoctor === doc.doctor_id && styles.doctorCardNameActive,
                          ]}>
                          Dr. {doc.full_name}
                        </Text>
                        <Text
                          style={[
                            styles.doctorCardSpec,
                            selectedDoctor === doc.doctor_id && styles.doctorCardSpecActive,
                          ]}>
                        {doc.specialization} | Lic. {doc.license_number}
                        </Text>
                      </View>
                      {selectedDoctor === doc.doctor_id && (
                        <MaterialCommunityIcons name="check-circle" size={24} color={AppColors.white} />
                      )}
                    </TouchableOpacity>
                  ))
                )}

                <TouchableOpacity
                  style={[styles.nextBtn, !selectedDoctor && styles.nextBtnDisabled]}
                  onPress={() => selectedDoctor && setBookingStep(2)}
                  disabled={!selectedDoctor}>
                  <Text style={styles.nextBtnText}>Continue</Text>
                  <MaterialCommunityIcons name="arrow-right" size={18} color={AppColors.white} />
                </TouchableOpacity>
              </>
            )}

            {/* ── Step 2: Pick Date & Time ── */}
            {bookingStep === 2 && (
              <>
                <Text style={styles.fieldLabel}>Select Date</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.dateScroll}
                  contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
                  {nextDays.map((d) => (
                    <TouchableOpacity
                      key={d.value}
                      style={[styles.dateChip, date === d.value && styles.dateChipActive]}
                      onPress={() => selectDate(d.value)}>
                      <Text style={[styles.dateChipWeekday, date === d.value && styles.dateChipTextActive]}>
                        {d.weekday}
                      </Text>
                      <Text style={[styles.dateChipDay, date === d.value && styles.dateChipTextActive]}>
                        {d.day}
                      </Text>
                      <Text style={[styles.dateChipMonth, date === d.value && styles.dateChipTextActive]}>
                        {d.label.split(' ')[0]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Or pick any date with calendar */}
                <Text style={styles.orText}>or pick another date</Text>
                <CalendarPicker
                  value={date}
                  onChange={(val) => selectDate(val)}
                  placeholder="DD-MM-YYYY"
                />
                {date.length === 10 && availableSlots.length === 0 && !loadingSlots && (
                  <TouchableOpacity style={styles.findSlotsBtn} onPress={() => selectedDoctor && fetchSlots(selectedDoctor, date)}>
                    <Text style={styles.findSlotsBtnText}>Find Available Slots</Text>
                  </TouchableOpacity>
                )}

                {loadingSlots && (
                  <View style={styles.slotsLoading}>
                    <ActivityIndicator color={AppColors.primary} size="small" />
                    <Text style={styles.slotsLoadingText}>Finding available slots...</Text>
                  </View>
                )}

                {!loadingSlots && availableSlots.length > 0 && (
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
                          <MaterialCommunityIcons
                            name="clock-outline"
                            size={14}
                            color={selectedSlot === slot ? AppColors.white : AppColors.textSecondary}
                          />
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

                {!loadingSlots && date && availableSlots.length === 0 && (
                  <View style={styles.noSlotsMsg}>
                    <MaterialCommunityIcons name="information-outline" size={18} color={AppColors.textLight} />
                    <Text style={styles.noSlotsMsgText}>
                      No slots found. Try selecting a date above or tap "Find Available Slots".
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.nextBtn, (!date || !selectedSlot) && styles.nextBtnDisabled]}
                  onPress={() => date && selectedSlot && setBookingStep(3)}
                  disabled={!date || !selectedSlot}>
                  <Text style={styles.nextBtnText}>Continue</Text>
                  <MaterialCommunityIcons name="arrow-right" size={18} color={AppColors.white} />
                </TouchableOpacity>
              </>
            )}

            {/* ── Step 3: Confirm ── */}
            {bookingStep === 3 && (
              <>
                <View style={styles.confirmCard}>
                  <Text style={styles.confirmTitle}>Booking Summary</Text>

                  <View style={styles.confirmRow}>
                    <View style={styles.confirmIconBg}>
                      <MaterialCommunityIcons name="account" size={18} color={AppColors.primary} />
                    </View>
                    <View>
                      <Text style={styles.confirmLabel}>Doctor</Text>
                      <Text style={styles.confirmValue}>
                        Dr. {selectedDoctorInfo?.full_name}
                      </Text>
                      <Text style={styles.confirmSub}>
                        {selectedDoctorInfo?.specialization} | Lic. {selectedDoctorInfo?.license_number}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.confirmDivider} />

                  <View style={styles.confirmRow}>
                    <View style={styles.confirmIconBg}>
                      <MaterialCommunityIcons name="calendar" size={18} color={AppColors.primary} />
                    </View>
                    <View>
                      <Text style={styles.confirmLabel}>Date & Time</Text>
                      <Text style={styles.confirmValue}>{formatDisplayDate(date)}</Text>
                      <Text style={styles.confirmSub}>{selectedSlot}</Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.fieldLabel}>Reason for Visit (Optional)</Text>
                <TextInput
                  style={styles.reasonInput}
                  placeholder="Describe your symptoms or reason for visit"
                  placeholderTextColor={AppColors.textLight}
                  value={reason}
                  onChangeText={setReason}
                  multiline
                  numberOfLines={3}
                />

                <TouchableOpacity
                  style={[styles.confirmBookBtn, loading && { opacity: 0.7 }]}
                  onPress={handleBook}
                  disabled={loading}>
                  {loading ? (
                    <ActivityIndicator color={AppColors.white} />
                  ) : (
                    <>
                      <MaterialCommunityIcons name="check-circle" size={20} color={AppColors.white} />
                      <Text style={styles.confirmBookBtnText}>Confirm Booking</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* ─── Reschedule Modal ─── */}
      <Modal visible={showReschedule} animationType="slide" presentationStyle="pageSheet">
        <ScrollView
          style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}
          contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 20 }}
          keyboardShouldPersistTaps="handled">
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => { setShowReschedule(false); setRescheduleAppt(null); }}>
              <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Reschedule</Text>
            <View style={{ width: 24 }} />
          </View>

          {rescheduleAppt && (
            <>
              {/* Current appointment info */}
              <View style={styles.rescheduleCurrentCard}>
                <Text style={styles.rescheduleCurrentLabel}>Current Appointment</Text>
                <View style={styles.rescheduleCurrentRow}>
                  <MaterialCommunityIcons name="account" size={16} color={AppColors.textSecondary} />
                  <Text style={styles.rescheduleCurrentText}>
                    Dr. {rescheduleAppt.doctor?.full_name || rescheduleAppt.doctor_name || 'Doctor'}
                  </Text>
                </View>
                <View style={styles.rescheduleCurrentRow}>
                  <MaterialCommunityIcons name="calendar" size={16} color={AppColors.textSecondary} />
                  <Text style={styles.rescheduleCurrentText}>
                    {formatDisplayDate(rescheduleAppt.appointment_date)} at {rescheduleAppt.appointment_time}
                  </Text>
                </View>
              </View>

              <Text style={styles.fieldLabel}>Select New Date</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.dateScroll}
                contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
                {nextDays.map((d) => (
                  <TouchableOpacity
                    key={d.value}
                    style={[styles.dateChip, rescheduleDate === d.value && styles.dateChipActive]}
                    onPress={() => fetchRescheduleSlots(d.value)}>
                    <Text style={[styles.dateChipWeekday, rescheduleDate === d.value && styles.dateChipTextActive]}>
                      {d.weekday}
                    </Text>
                    <Text style={[styles.dateChipDay, rescheduleDate === d.value && styles.dateChipTextActive]}>
                      {d.day}
                    </Text>
                    <Text style={[styles.dateChipMonth, rescheduleDate === d.value && styles.dateChipTextActive]}>
                      {d.label.split(' ')[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Or pick any date with calendar */}
              <Text style={[styles.orText, { marginTop: 8 }]}>or pick another date</Text>
              <CalendarPicker
                value={rescheduleDate}
                onChange={(val) => { if (val) fetchRescheduleSlots(val); else setRescheduleDate(''); }}
                placeholder="DD-MM-YYYY"
              />

              {loadingRescheduleSlots && (
                <View style={styles.slotsLoading}>
                  <ActivityIndicator color={AppColors.primary} size="small" />
                  <Text style={styles.slotsLoadingText}>Finding available slots...</Text>
                </View>
              )}

              {!loadingRescheduleSlots && rescheduleSlots.length > 0 && (
                <>
                  <Text style={styles.fieldLabel}>Select New Time</Text>
                  <View style={styles.slotsGrid}>
                    {rescheduleSlots.map((slot) => (
                      <TouchableOpacity
                        key={slot}
                        style={[
                          styles.slotChip,
                          rescheduleSelectedSlot === slot && styles.slotChipActive,
                        ]}
                        onPress={() => setRescheduleSelectedSlot(slot)}>
                        <MaterialCommunityIcons
                          name="clock-outline"
                          size={14}
                          color={rescheduleSelectedSlot === slot ? AppColors.white : AppColors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.slotText,
                            rescheduleSelectedSlot === slot && styles.slotTextActive,
                          ]}>
                          {slot}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              {!loadingRescheduleSlots && rescheduleDate && rescheduleSlots.length === 0 && (
                <View style={styles.noSlotsMsg}>
                  <MaterialCommunityIcons name="information-outline" size={18} color={AppColors.warning} />
                  <Text style={styles.noSlotsMsgText}>No available slots on this date. Try another date.</Text>
                </View>
              )}

              <TouchableOpacity
                style={[
                  styles.confirmBookBtn,
                  (!rescheduleDate || !rescheduleSelectedSlot) && styles.nextBtnDisabled,
                  rescheduling && { opacity: 0.7 },
                ]}
                onPress={handleReschedule}
                disabled={!rescheduleDate || !rescheduleSelectedSlot || rescheduling}>
                {rescheduling ? (
                  <ActivityIndicator color={AppColors.white} />
                ) : (
                  <>
                    <MaterialCommunityIcons name="swap-horizontal" size={20} color={AppColors.white} />
                    <Text style={styles.confirmBookBtnText}>Confirm Reschedule</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: AppColors.background,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: AppColors.text, letterSpacing: -0.3 },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  bookBtnText: { color: AppColors.white, fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },

  // Tabs
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: AppColors.background,
    gap: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  tabActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  tabText: { fontSize: 13, fontWeight: '700', color: AppColors.textSecondary },
  tabTextActive: { color: AppColors.white },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyText: { fontSize: 15, color: AppColors.textSecondary },
  emptyBookBtn: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 999,
    marginTop: 8,
  },
  emptyBookBtnText: { color: AppColors.white, fontSize: 14, fontWeight: '700' },

  // Appointment cards
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 18,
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
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardDoctor: { fontSize: 15, fontWeight: '700', color: AppColors.text },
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

  // Action buttons
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  rescheduleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: AppColors.primary,
    backgroundColor: AppColors.surface,
  },
  rescheduleBtnText: { color: AppColors.primary, fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  cancelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: AppColors.error,
  },
  cancelBtnText: { color: AppColors.error, fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },

  // Modal
  modalContainer: { flex: 1, backgroundColor: AppColors.white },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: AppColors.text },

  // Step indicator
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    marginBottom: 24,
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

  // Field labels
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
    marginTop: 20,
    marginBottom: 10,
  },

  // Doctor search bar
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: AppColors.text,
    padding: 0,
  },

  // Doctor selection cards (Step 1)
  doctorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: AppColors.border,
    gap: 12,
  },
  doctorCardActive: {
    backgroundColor: AppColors.primary,
    borderColor: AppColors.primary,
  },
  doctorAvatarBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doctorAvatarBgActive: { backgroundColor: 'rgba(255,255,255,0.25)' },
  doctorCardName: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  doctorCardNameActive: { color: AppColors.white },
  doctorCardSpec: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  doctorCardSpecActive: { color: AppColors.primaryLight },

  // Date picker (horizontal scroll)
  dateScroll: { flexGrow: 0 },
  dateChip: {
    width: 64,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: AppColors.surface,
    borderWidth: 1.5,
    borderColor: AppColors.border,
    alignItems: 'center',
    gap: 2,
  },
  dateChipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  dateChipWeekday: { fontSize: 11, fontWeight: '600', color: AppColors.textLight },
  dateChipDay: { fontSize: 20, fontWeight: '700', color: AppColors.text },
  dateChipMonth: { fontSize: 11, fontWeight: '600', color: AppColors.textSecondary },
  dateChipTextActive: { color: AppColors.white },
  orText: {
    fontSize: 13,
    color: AppColors.textLight,
    textAlign: 'center',
    marginVertical: 12,
  },
  dateInput: {
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: AppColors.text,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  findSlotsBtn: {
    backgroundColor: AppColors.secondary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  findSlotsBtnText: { color: AppColors.white, fontSize: 14, fontWeight: '600' },

  // Slots
  slotsLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 20,
  },
  slotsLoadingText: { fontSize: 14, color: AppColors.textSecondary },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slotChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  noSlotsMsg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
  },
  noSlotsMsgText: { fontSize: 13, color: AppColors.textSecondary, flex: 1 },

  // Reason input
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

  // Next / Continue button
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppColors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 24,
  },
  nextBtnDisabled: { opacity: 0.4 },
  nextBtnText: { color: AppColors.white, fontSize: 16, fontWeight: '700' },

  // Confirm booking summary (Step 3)
  confirmCard: {
    backgroundColor: AppColors.surface,
    borderRadius: 16,
    padding: 20,
    marginTop: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  confirmTitle: { fontSize: 16, fontWeight: '700', color: AppColors.text, marginBottom: 16 },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  confirmIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmLabel: { fontSize: 12, color: AppColors.textLight, marginBottom: 2 },
  confirmValue: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  confirmSub: { fontSize: 13, color: AppColors.textSecondary, marginTop: 1 },
  confirmDivider: {
    height: 1,
    backgroundColor: AppColors.border,
    marginVertical: 14,
  },
  confirmBookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppColors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 24,
  },
  confirmBookBtnText: { color: AppColors.white, fontSize: 17, fontWeight: '700' },

  // Reschedule modal
  rescheduleCurrentCard: {
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: AppColors.border,
    gap: 8,
  },
  rescheduleCurrentLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: AppColors.textSecondary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  rescheduleCurrentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rescheduleCurrentText: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
  },
});
