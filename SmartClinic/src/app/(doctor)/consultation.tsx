import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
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
import type { Appointment } from '@/types';

interface PrescriptionEntry {
  id: number;
  medication_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

let prescriptionIdCounter = 0;

function formatDisplayDate(dateStr: string): string {
  try {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-MY', { weekday: 'short', month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function DoctorConsultation() {
  const insets = useSafeAreaInsets();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedApt, setSelectedApt] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(false);

  // Consultation form
  const [symptoms, setSymptoms] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [treatment, setTreatment] = useState('');

  // Inline prescriptions
  const [prescriptions, setPrescriptions] = useState<PrescriptionEntry[]>([]);
  const [showAddRx, setShowAddRx] = useState(false);
  const [rxForm, setRxForm] = useState({
    medication_name: '',
    dosage: '',
    frequency: '',
    duration: '',
    instructions: '',
  });

  // Step: 1 = consultation form, 2 = review & submit
  const [step, setStep] = useState(1);

  const loadData = useCallback(async () => {
    try {
      const data = await api.getAppointments();
      const active = data.filter(
        (a) => a.status === 'Confirmed' || a.status === 'Pending'
      );
      setAppointments(active);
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

  const handleSubmit = async () => {
    if (!selectedApt) return;
    if (!diagnosis.trim()) {
      Alert.alert('Error', 'Diagnosis is required.');
      return;
    }
    setLoading(true);
    try {
      // 1. Create the medical record
      const record = await api.createMedicalRecord({
        patient_id: selectedApt.patient_id,
        appointment_id: selectedApt.appointment_id,
        diagnosis: diagnosis.trim(),
        symptoms: symptoms.trim() || undefined,
        treatment: treatment.trim() || undefined,
      });

      // 2. Create prescriptions if any
      for (const rx of prescriptions) {
        await api.createPrescription({
          record_id: record.record_id,
          medication_name: rx.medication_name,
          dosage: rx.dosage,
          frequency: rx.frequency,
          duration: rx.duration || undefined,
          instructions: rx.instructions || undefined,
        });
      }

      // 3. Mark appointment as Completed
      try {
        await api.updateAppointment(selectedApt.appointment_id, {
          status: 'Completed',
        } as any);
      } catch {
        // If doctor can't update status, that's OK — staff will handle it
      }

      Alert.alert(
        'Consultation Complete',
        `Medical record saved${prescriptions.length > 0 ? ` with ${prescriptions.length} prescription(s)` : ''}.`
      );
      setSelectedApt(null);
      resetForm();
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setSymptoms('');
    setDiagnosis('');
    setTreatment('');
    setPrescriptions([]);
    setStep(1);
    resetRxForm();
  };

  const resetRxForm = () => {
    setRxForm({
      medication_name: '',
      dosage: '',
      frequency: '',
      duration: '',
      instructions: '',
    });
  };

  const addPrescription = () => {
    if (!rxForm.medication_name || !rxForm.dosage || !rxForm.frequency) {
      Alert.alert('Error', 'Please fill in medication name, dosage, and frequency.');
      return;
    }
    setPrescriptions((prev) => [
      ...prev,
      { ...rxForm, id: ++prescriptionIdCounter },
    ]);
    setShowAddRx(false);
    resetRxForm();
  };

  const removePrescription = (id: number) => {
    setPrescriptions((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Consultation</Text>
        <Text style={styles.headerSub}>Record diagnoses and prescribe medications</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />
        }>
        {appointments.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconBg}>
              <Ionicons name="clipboard-outline" size={48} color={AppColors.textLight} />
            </View>
            <Text style={styles.emptyTitle}>No Pending Consultations</Text>
            <Text style={styles.emptySubtext}>
              Confirmed appointments will appear here for consultation.
            </Text>
          </View>
        ) : (
          appointments.map((apt) => (
            <TouchableOpacity
              key={apt.appointment_id}
              style={styles.card}
              onPress={() => setSelectedApt(apt)}
              activeOpacity={0.7}>
              <View style={styles.cardRow}>
                <View style={styles.cardIcon}>
                  <Ionicons name="person" size={20} color={AppColors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardPatient}>
                    {apt.patient?.full_name || apt.patient_name || 'Patient'}
                  </Text>
                  <Text style={styles.cardTime}>
                    {formatDisplayDate(apt.appointment_date)} at {apt.appointment_time}
                  </Text>
                  {apt.reason && (
                    <Text style={styles.cardReason}>Reason: {apt.reason}</Text>
                  )}
                </View>
                <StatusBadge status={apt.status} />
              </View>
              <View style={styles.startConsultation}>
                <Ionicons name="clipboard" size={16} color={AppColors.primary} />
                <Text style={styles.startConsultationText}>Start Consultation</Text>
                <Ionicons name="arrow-forward" size={16} color={AppColors.primary} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Consultation Modal */}
      <Modal visible={!!selectedApt} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                if (step > 1) {
                  setStep(step - 1);
                } else {
                  setSelectedApt(null);
                  resetForm();
                }
              }}>
              <Ionicons
                name={step > 1 ? 'arrow-back' : 'close'}
                size={24}
                color={AppColors.text}
              />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {step === 1 ? 'Record Consultation' : 'Review & Submit'}
            </Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView
            contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 20 }}
            keyboardShouldPersistTaps="handled">

            {/* Patient info */}
            {selectedApt && (
              <View style={styles.patientInfo}>
                <View style={styles.patientInfoIcon}>
                  <Ionicons name="person" size={20} color={AppColors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.patientInfoName}>
                    {selectedApt.patient?.full_name || selectedApt.patient_name || 'Patient'}
                  </Text>
                  <Text style={styles.patientInfoDate}>
                    {formatDisplayDate(selectedApt.appointment_date)} at {selectedApt.appointment_time}
                  </Text>
                </View>
                <StatusBadge status={selectedApt.status} />
              </View>
            )}

            {selectedApt?.reason && (
              <View style={styles.reasonBanner}>
                <Ionicons name="chatbubble-outline" size={14} color={AppColors.textSecondary} />
                <Text style={styles.reasonBannerText}>Patient's reason: {selectedApt.reason}</Text>
              </View>
            )}

            {/* ── Step 1: Consultation Form ── */}
            {step === 1 && (
              <>
                <Text style={styles.fieldLabel}>Symptoms</Text>
                <TextInput
                  style={styles.textArea}
                  placeholder="Describe the patient's symptoms..."
                  placeholderTextColor={AppColors.textLight}
                  value={symptoms}
                  onChangeText={setSymptoms}
                  multiline
                  numberOfLines={3}
                />

                <Text style={styles.fieldLabel}>
                  Diagnosis <Text style={{ color: AppColors.error }}>*</Text>
                </Text>
                <TextInput
                  style={styles.textArea}
                  placeholder="Enter your diagnosis..."
                  placeholderTextColor={AppColors.textLight}
                  value={diagnosis}
                  onChangeText={setDiagnosis}
                  multiline
                  numberOfLines={3}
                />

                <Text style={styles.fieldLabel}>Treatment Plan</Text>
                <TextInput
                  style={styles.textArea}
                  placeholder="Describe the treatment plan..."
                  placeholderTextColor={AppColors.textLight}
                  value={treatment}
                  onChangeText={setTreatment}
                  multiline
                  numberOfLines={3}
                />

                {/* Prescriptions section */}
                <View style={styles.rxSectionHeader}>
                  <Text style={styles.fieldLabel}>Prescriptions</Text>
                  <TouchableOpacity
                    style={styles.addRxBtn}
                    onPress={() => setShowAddRx(true)}>
                    <Ionicons name="add" size={16} color={AppColors.white} />
                    <Text style={styles.addRxBtnText}>Add Medication</Text>
                  </TouchableOpacity>
                </View>

                {prescriptions.length === 0 ? (
                  <View style={styles.noRxMsg}>
                    <Ionicons name="medkit-outline" size={18} color={AppColors.textLight} />
                    <Text style={styles.noRxMsgText}>
                      No medications added yet. Tap "Add Medication" to prescribe.
                    </Text>
                  </View>
                ) : (
                  prescriptions.map((rx) => (
                    <View key={rx.id} style={styles.rxPreviewCard}>
                      <View style={styles.rxPreviewRow}>
                        <Ionicons name="medkit" size={16} color={AppColors.primary} />
                        <Text style={styles.rxPreviewName}>{rx.medication_name}</Text>
                        <TouchableOpacity onPress={() => removePrescription(rx.id)}>
                          <Ionicons name="trash-outline" size={18} color={AppColors.error} />
                        </TouchableOpacity>
                      </View>
                      <Text style={styles.rxPreviewDetail}>
                        {rx.dosage} | {rx.frequency}{rx.duration ? ` | ${rx.duration}` : ''}
                      </Text>
                      {rx.instructions ? (
                        <Text style={styles.rxPreviewInstr}>{rx.instructions}</Text>
                      ) : null}
                    </View>
                  ))
                )}

                <TouchableOpacity
                  style={[styles.nextBtn, !diagnosis.trim() && { opacity: 0.4 }]}
                  onPress={() => {
                    if (!diagnosis.trim()) {
                      Alert.alert('Error', 'Diagnosis is required.');
                      return;
                    }
                    setStep(2);
                  }}
                  disabled={!diagnosis.trim()}>
                  <Text style={styles.nextBtnText}>Review & Submit</Text>
                  <Ionicons name="arrow-forward" size={18} color={AppColors.white} />
                </TouchableOpacity>
              </>
            )}

            {/* ── Step 2: Review ── */}
            {step === 2 && (
              <>
                <View style={styles.reviewCard}>
                  <Text style={styles.reviewTitle}>Consultation Summary</Text>

                  {symptoms.trim() && (
                    <View style={styles.reviewSection}>
                      <Text style={styles.reviewLabel}>Symptoms</Text>
                      <Text style={styles.reviewValue}>{symptoms}</Text>
                    </View>
                  )}

                  <View style={styles.reviewSection}>
                    <Text style={styles.reviewLabel}>Diagnosis</Text>
                    <Text style={styles.reviewValue}>{diagnosis}</Text>
                  </View>

                  {treatment.trim() && (
                    <View style={styles.reviewSection}>
                      <Text style={styles.reviewLabel}>Treatment</Text>
                      <Text style={styles.reviewValue}>{treatment}</Text>
                    </View>
                  )}

                  {prescriptions.length > 0 && (
                    <View style={styles.reviewSection}>
                      <Text style={styles.reviewLabel}>
                        Prescriptions ({prescriptions.length})
                      </Text>
                      {prescriptions.map((rx) => (
                        <View key={rx.id} style={styles.reviewRxItem}>
                          <Text style={styles.reviewRxName}>{rx.medication_name}</Text>
                          <Text style={styles.reviewRxDetail}>
                            {rx.dosage} | {rx.frequency}{rx.duration ? ` | ${rx.duration}` : ''}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                <View style={styles.infoBar}>
                  <Ionicons name="information-circle" size={18} color={AppColors.primary} />
                  <Text style={styles.infoBarText}>
                    This will save the medical record{prescriptions.length > 0 ? ' and prescriptions' : ''} and mark the appointment as completed.
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.submitBtn, loading && { opacity: 0.7 }]}
                  onPress={handleSubmit}
                  disabled={loading}>
                  {loading ? (
                    <ActivityIndicator color={AppColors.white} />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={20} color={AppColors.white} />
                      <Text style={styles.submitBtnText}>Submit Consultation</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Add Prescription Modal */}
      <Modal visible={showAddRx} animationType="slide" transparent>
        <View style={styles.rxModalOverlay}>
          <View style={[styles.rxModalContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.rxModalHeader}>
              <Text style={styles.rxModalTitle}>Add Medication</Text>
              <TouchableOpacity onPress={() => { setShowAddRx(false); resetRxForm(); }}>
                <Ionicons name="close" size={24} color={AppColors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.rxFieldLabel}>Medication Name *</Text>
              <TextInput
                style={styles.rxInput}
                placeholder="e.g., Paracetamol 500mg"
                placeholderTextColor={AppColors.textLight}
                value={rxForm.medication_name}
                onChangeText={(v) => setRxForm((f) => ({ ...f, medication_name: v }))}
              />

              <View style={styles.rxInputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rxFieldLabel}>Dosage *</Text>
                  <TextInput
                    style={styles.rxInput}
                    placeholder="e.g., 1 tablet"
                    placeholderTextColor={AppColors.textLight}
                    value={rxForm.dosage}
                    onChangeText={(v) => setRxForm((f) => ({ ...f, dosage: v }))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rxFieldLabel}>Frequency *</Text>
                  <TextInput
                    style={styles.rxInput}
                    placeholder="e.g., 3x daily"
                    placeholderTextColor={AppColors.textLight}
                    value={rxForm.frequency}
                    onChangeText={(v) => setRxForm((f) => ({ ...f, frequency: v }))}
                  />
                </View>
              </View>

              <Text style={styles.rxFieldLabel}>Duration</Text>
              <TextInput
                style={styles.rxInput}
                placeholder="e.g., 5 days"
                placeholderTextColor={AppColors.textLight}
                value={rxForm.duration}
                onChangeText={(v) => setRxForm((f) => ({ ...f, duration: v }))}
              />

              <Text style={styles.rxFieldLabel}>Instructions</Text>
              <TextInput
                style={[styles.rxInput, { minHeight: 60 }]}
                placeholder="e.g., Take after meals"
                placeholderTextColor={AppColors.textLight}
                value={rxForm.instructions}
                onChangeText={(v) => setRxForm((f) => ({ ...f, instructions: v }))}
                multiline
              />

              <TouchableOpacity style={styles.rxSaveBtn} onPress={addPrescription}>
                <Ionicons name="add-circle" size={18} color={AppColors.white} />
                <Text style={styles.rxSaveBtnText}>Add to Prescriptions</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  headerSub: { fontSize: 13, color: AppColors.textSecondary, marginTop: 4 },

  // Empty state
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  emptyIconBg: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: AppColors.text },
  emptySubtext: { fontSize: 14, color: AppColors.textSecondary, textAlign: 'center', paddingHorizontal: 40 },

  // Appointment cards
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardPatient: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  cardTime: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  cardReason: { fontSize: 12, color: AppColors.textLight, marginTop: 4, fontStyle: 'italic' },
  startConsultation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: AppColors.surface,
  },
  startConsultationText: { fontSize: 14, fontWeight: '600', color: AppColors.primary },

  // Modal
  modalContainer: { flex: 1, backgroundColor: AppColors.white },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: AppColors.text },

  // Patient info banner
  patientInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AppColors.surface,
    padding: 14,
    borderRadius: 14,
    marginBottom: 12,
  },
  patientInfoIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patientInfoName: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  patientInfoDate: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  reasonBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    padding: 10,
    marginBottom: 16,
  },
  reasonBannerText: { fontSize: 13, color: '#92400E', flex: 1 },

  // Form fields
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
    marginTop: 16,
    marginBottom: 8,
  },
  textArea: {
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: AppColors.text,
    borderWidth: 1,
    borderColor: AppColors.border,
    textAlignVertical: 'top',
    minHeight: 90,
  },

  // Prescription section in consultation
  rxSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addRxBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addRxBtnText: { color: AppColors.white, fontSize: 13, fontWeight: '600' },
  noRxMsg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    padding: 14,
  },
  noRxMsgText: { fontSize: 13, color: AppColors.textSecondary, flex: 1 },

  // Rx preview cards
  rxPreviewCard: {
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  rxPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rxPreviewName: { fontSize: 14, fontWeight: '600', color: AppColors.text, flex: 1 },
  rxPreviewDetail: { fontSize: 13, color: AppColors.textSecondary, marginTop: 4, paddingLeft: 24 },
  rxPreviewInstr: { fontSize: 12, color: AppColors.textLight, marginTop: 2, paddingLeft: 24, fontStyle: 'italic' },

  // Next button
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
  nextBtnText: { color: AppColors.white, fontSize: 16, fontWeight: '700' },

  // Review card (Step 2)
  reviewCard: {
    backgroundColor: AppColors.surface,
    borderRadius: 16,
    padding: 20,
    marginTop: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  reviewTitle: { fontSize: 16, fontWeight: '700', color: AppColors.text, marginBottom: 14 },
  reviewSection: {
    marginBottom: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  reviewLabel: { fontSize: 12, fontWeight: '600', color: AppColors.textLight, marginBottom: 4 },
  reviewValue: { fontSize: 14, color: AppColors.text, lineHeight: 20 },
  reviewRxItem: {
    backgroundColor: AppColors.white,
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
  },
  reviewRxName: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  reviewRxDetail: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },

  infoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E0F2FE',
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
  },
  infoBarText: { fontSize: 13, color: '#0369A1', flex: 1, lineHeight: 18 },

  // Submit button
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppColors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 20,
  },
  submitBtnText: { color: AppColors.white, fontSize: 17, fontWeight: '700' },

  // Add Prescription modal
  rxModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  rxModalContent: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    maxHeight: '80%',
  },
  rxModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  rxModalTitle: { fontSize: 18, fontWeight: '700', color: AppColors.text },
  rxFieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.text,
    marginTop: 12,
    marginBottom: 6,
  },
  rxInput: {
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: AppColors.text,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  rxInputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  rxSaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppColors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 20,
  },
  rxSaveBtnText: { color: AppColors.white, fontSize: 15, fontWeight: '700' },
});
