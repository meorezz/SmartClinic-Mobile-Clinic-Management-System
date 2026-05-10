import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useState, memo, useRef, useEffect } from 'react';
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
  FlatList,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { StatusBadge } from '@/components/StatusBadge';
import * as api from '@/services/api';
import type { Appointment, Medicine } from '@/types';

interface PrescriptionEntry {
  id: number;
  medicine_id: number;
  display_name: string;
  dosage_form?: string;
  retail_price: number | null;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

let prescriptionIdCounter = 0;

// ── Predefined option lists ───────────────────────────────────────────────────
const DOSAGE_OPTIONS = [
  '½ tablet', '1 tablet', '1½ tablets', '2 tablets',
  '1 capsule', '2 capsules',
  '1 teaspoon (5 ml)', '2 teaspoons (10 ml)', '1 tablespoon (15 ml)',
  '1 sachet', '1 puff', '2 puffs',
  '1 drop', '2 drops',
  '1 injection (as directed)',
];

const FREQUENCY_OPTIONS = [
  'Once daily (OD)', 'Twice daily (BD)', 'Three times daily (TDS)',
  'Four times daily (QID)', 'Every 4 hours', 'Every 6 hours',
  'Every 8 hours', 'Every 12 hours',
  'Once weekly', 'Twice weekly',
  'At bedtime (ON)', 'As needed (PRN)',
];

const DURATION_OPTIONS = [
  '1 day', '3 days', '5 days', '7 days',
  '10 days', '14 days', '1 month', '2 months', '3 months',
  'Until finished', 'Ongoing / Indefinite',
];

const INSTRUCTION_OPTIONS = [
  'Take after meals', 'Take before meals', 'Take with food',
  'Take on empty stomach', 'Take with a full glass of water',
  'Swallow whole — do not crush or chew', 'Dissolve in water before taking',
  'Apply to affected area', 'Apply a thin layer to affected area',
  'Use as directed', 'Take at bedtime',
  'Avoid alcohol while on this medication',
  'May cause drowsiness — do not drive',
];

// ── Option picker bottom sheet ────────────────────────────────────────────────
interface OptionPickerSheetProps {
  visible: boolean;
  title: string;
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}

const OptionPickerSheet = memo(({
  visible, title, options, selected, onSelect, onClose,
}: OptionPickerSheetProps) => (
  <Modal visible={visible} animationType="slide" transparent>
    <TouchableOpacity style={styles.optionOverlay} activeOpacity={1} onPress={onClose}>
      <TouchableOpacity activeOpacity={1} style={styles.optionSheet}>
        <View style={styles.optionSheetHandle} />
        <Text style={styles.optionSheetTitle}>{title}</Text>
        <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt}
              style={[styles.optionItem, selected === opt && styles.optionItemSelected]}
              onPress={() => { onSelect(opt); onClose(); }}
              activeOpacity={0.7}>
              <Text style={[styles.optionItemText, selected === opt && styles.optionItemTextSelected]}>
                {opt}
              </Text>
              {selected === opt && (
                <MaterialCommunityIcons name="check" size={18} color={AppColors.primary} />
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </TouchableOpacity>
    </TouchableOpacity>
  </Modal>
));

// ── Tappable field button ─────────────────────────────────────────────────────
interface FieldPickerBtnProps {
  label: string;
  value: string;
  placeholder: string;
  required?: boolean;
  onPress: () => void;
}

const FieldPickerBtn = memo(({ label, value, placeholder, required, onPress }: FieldPickerBtnProps) => (
  <>
    <Text style={styles.rxFieldLabel}>
      {label}{required && <Text style={{ color: AppColors.error }}> *</Text>}
    </Text>
    <TouchableOpacity style={styles.fieldPickerBtn} onPress={onPress} activeOpacity={0.7}>
      <Text style={[styles.fieldPickerText, !value && styles.fieldPickerPlaceholder]}>
        {value || placeholder}
      </Text>
      <MaterialCommunityIcons name="chevron-down" size={16} color={AppColors.textSecondary} />
    </TouchableOpacity>
  </>
));

interface MedicineItemProps {
  item: Medicine;
  onSelect: (med: Medicine) => void;
}

const MedicineItem = memo(({ item, onSelect }: MedicineItemProps) => (
  <TouchableOpacity
    style={styles.medicineItem}
    onPress={() => onSelect(item)}
    activeOpacity={0.7}>
    <View style={styles.medicineItemIcon}>
      <MaterialCommunityIcons name="medical-bag" size={18} color={AppColors.primary} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={styles.medicineItemGeneric}>
        {item.generic_name}{item.strength ? ` ${item.strength}` : ''}
      </Text>
      {item.brand_name && (
        <Text style={styles.medicineItemBrand}>
          {item.brand_name}
          {item.dosage_form ? ` · ${item.dosage_form}` : ''}
        </Text>
      )}
    </View>
    {item.retail_price != null && (
      <Text style={styles.medicineItemPrice}>
        RM {item.retail_price.toFixed(2)}
      </Text>
    )}
    <MaterialCommunityIcons name="chevron-right" size={16} color={AppColors.textLight} />
  </TouchableOpacity>
));

function formatDisplayDate(dateStr: string): string {
  try {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-MY', { weekday: 'short', month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

function buildDisplayName(med: Medicine): string {
  const generic = [med.generic_name, med.strength].filter(Boolean).join(' ');
  return med.brand_name ? `${generic} (${med.brand_name})` : generic;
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
    dosage: '',
    frequency: '',
    duration: '',
    instructions: '',
  });

  // Option picker state
  const [activePicker, setActivePicker] = useState<'dosage' | 'frequency' | 'duration' | 'instructions' | null>(null);

  // Medicine picker state
  const [showMedicinePicker, setShowMedicinePicker] = useState(false);
  const [medicineSearch, setMedicineSearch] = useState('');
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [medicineLoading, setMedicineLoading] = useState(false);
  const [medicineError, setMedicineError] = useState<string | null>(null);
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);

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

  // ── Medicine search ──────────────────────────────────────────────────────────
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const searchMedicines = useCallback(async (query: string) => {
    setMedicineLoading(true);
    setMedicineError(null);
    try {
      const results = await api.getMedicines(query);
      setMedicines(results);
      if (results.length === 0 && query) {
        setMedicineError(`No results for "${query}"`);
      }
    } catch (err: any) {
      setMedicines([]);
      setMedicineError(`API error: ${err.message}`);
    } finally {
      setMedicineLoading(false);
    }
  }, []);

  const openMedicinePicker = () => {
    setMedicineSearch('');
    setMedicines([]);
    setMedicineError(null);
    setShowMedicinePicker(true);
    // Don't load all medicines upfront — wait for user to type
  };

  const onMedicineSearchChange = (text: string) => {
    setMedicineSearch(text);
    setMedicineError(null);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (!text.trim()) {
      // Empty search — clear results but don't hit the API
      setMedicines([]);
      return;
    }
    searchDebounceRef.current = setTimeout(() => {
      searchMedicines(text);
    }, 300);
  };

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, []);

  const selectMedicine = useCallback((med: Medicine) => {
    setSelectedMedicine(med);
    setShowMedicinePicker(false);
  }, []);

  const renderMedicineItem = useCallback(
    ({ item }: { item: Medicine }) => (
      <MedicineItem item={item} onSelect={selectMedicine} />
    ),
    [selectMedicine]
  );

  const keyExtractor = useCallback(
    (item: Medicine) => item.medicine_id.toString(),
    []
  );

  // ── Submit consultation ──────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!selectedApt) return;
    if (!diagnosis.trim()) {
      Alert.alert('Error', 'Diagnosis is required.');
      return;
    }
    setLoading(true);
    try {
      const record = await api.createMedicalRecord({
        patient_id: selectedApt.patient_id,
        appointment_id: selectedApt.appointment_id,
        diagnosis: diagnosis.trim(),
        symptoms: symptoms.trim() || undefined,
        treatment: treatment.trim() || undefined,
      });

      for (const rx of prescriptions) {
        await api.createPrescription({
          record_id: record.record_id,
          medicine_id: rx.medicine_id,
          dosage: rx.dosage,
          frequency: rx.frequency,
          duration: rx.duration || undefined,
          instructions: rx.instructions || undefined,
        });
      }

      try {
        await api.updateAppointment(selectedApt.appointment_id, {
          status: 'Completed',
        } as any);
      } catch {
        // If doctor can't update status, staff will handle it
      }

      // Auto-generate bill with medicine costs for clinic staff
      try {
        const medicineTotal = prescriptions.reduce(
          (sum, rx) => sum + (rx.retail_price ?? 0), 0
        );
        const lines = prescriptions.map(
          (rx) => `${rx.display_name}: RM ${(rx.retail_price ?? 0).toFixed(2)}`
        );
        const descriptionLines = [
          `Diagnosis: ${diagnosis.trim().slice(0, 100)}`,
          ...(lines.length > 0 ? ['--- Prescriptions ---', ...lines] : []),
          `Medicine Total: RM ${medicineTotal.toFixed(2)}`,
        ];
        await api.createBilling({
          appointment_id: selectedApt.appointment_id,
          total_amount: medicineTotal,
          description: descriptionLines.join('\n'),
        });
      } catch {
        // Billing creation failure should not block the consultation
      }

      Alert.alert(
        'Consultation Complete',
        `Medical record saved${prescriptions.length > 0 ? ` with ${prescriptions.length} prescription(s)` : ''}. A bill has been sent to clinic staff.`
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
    setRxForm({ dosage: '', frequency: '', duration: '', instructions: '' });
    setSelectedMedicine(null);
    setMedicineSearch('');
    setMedicines([]);
  };

  const addPrescription = () => {
    if (!selectedMedicine) {
      Alert.alert('Error', 'Please select a medication from the list.');
      return;
    }
    if (!rxForm.dosage || !rxForm.frequency) {
      Alert.alert('Error', 'Please fill in dosage and frequency.');
      return;
    }
    setPrescriptions((prev) => [
      ...prev,
      {
        id: ++prescriptionIdCounter,
        medicine_id: selectedMedicine.medicine_id,
        display_name: buildDisplayName(selectedMedicine),
        dosage_form: selectedMedicine.dosage_form ?? undefined,
        retail_price: selectedMedicine.retail_price ?? null,
        ...rxForm,
      },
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
              <MaterialCommunityIcons name="clipboard-outline" size={48} color={AppColors.textLight} />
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
                  <MaterialCommunityIcons name="account" size={20} color={AppColors.primary} />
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
                <MaterialCommunityIcons name="clipboard-text" size={16} color={AppColors.primary} />
                <Text style={styles.startConsultationText}>Start Consultation</Text>
                <MaterialCommunityIcons name="arrow-right" size={16} color={AppColors.primary} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* ── Consultation Modal ── */}
      <Modal visible={!!selectedApt} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                if (step > 1) setStep(step - 1);
                else { setSelectedApt(null); resetForm(); }
              }}>
              <MaterialCommunityIcons name={step > 1 ? 'arrow-left' : 'close'} size={24} color={AppColors.text} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {step === 1 ? 'Record Consultation' : 'Review & Submit'}
            </Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView
            contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 20 }}
            keyboardShouldPersistTaps="handled">

            {selectedApt && (
              <View style={styles.patientInfo}>
                <View style={styles.patientInfoIcon}>
                  <MaterialCommunityIcons name="account" size={20} color={AppColors.primary} />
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
                <MaterialCommunityIcons name="chat-outline" size={14} color={AppColors.textSecondary} />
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

                <View style={styles.rxSectionHeader}>
                  <Text style={styles.fieldLabel}>Prescriptions</Text>
                  <TouchableOpacity style={styles.addRxBtn} onPress={() => setShowAddRx(true)}>
                    <MaterialCommunityIcons name="plus" size={16} color={AppColors.white} />
                    <Text style={styles.addRxBtnText}>Add Medication</Text>
                  </TouchableOpacity>
                </View>

                {prescriptions.length === 0 ? (
                  <View style={styles.noRxMsg}>
                    <MaterialCommunityIcons name="medical-bag" size={18} color={AppColors.textLight} />
                    <Text style={styles.noRxMsgText}>
                      No medications added yet. Tap "Add Medication" to prescribe.
                    </Text>
                  </View>
                ) : (
                  prescriptions.map((rx) => (
                    <View key={rx.id} style={styles.rxPreviewCard}>
                      <View style={styles.rxPreviewRow}>
                        <MaterialCommunityIcons name="medical-bag" size={16} color={AppColors.primary} />
                        <Text style={styles.rxPreviewName}>{rx.display_name}</Text>
                        <TouchableOpacity onPress={() => removePrescription(rx.id)}>
                          <MaterialCommunityIcons name="trash-can-outline" size={18} color={AppColors.error} />
                        </TouchableOpacity>
                      </View>
                      {rx.dosage_form && (
                        <Text style={styles.rxPreviewForm}>{rx.dosage_form}</Text>
                      )}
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
                    if (!diagnosis.trim()) { Alert.alert('Error', 'Diagnosis is required.'); return; }
                    setStep(2);
                  }}
                  disabled={!diagnosis.trim()}>
                  <Text style={styles.nextBtnText}>Review & Submit</Text>
                  <MaterialCommunityIcons name="arrow-right" size={18} color={AppColors.white} />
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
                          <Text style={styles.reviewRxName}>{rx.display_name}</Text>
                          <Text style={styles.reviewRxDetail}>
                            {rx.dosage} | {rx.frequency}{rx.duration ? ` | ${rx.duration}` : ''}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                <View style={styles.infoBar}>
                  <MaterialCommunityIcons name="information" size={18} color={AppColors.primary} />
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
                      <MaterialCommunityIcons name="check-circle" size={20} color={AppColors.white} />
                      <Text style={styles.submitBtnText}>Submit Consultation</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* ── Add Prescription Modal ── */}
      <Modal visible={showAddRx} animationType="slide" transparent>
        <View style={styles.rxModalOverlay}>
          <View style={[styles.rxModalContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.rxModalHeader}>
              <Text style={styles.rxModalTitle}>Add Medication</Text>
              <TouchableOpacity onPress={() => { setShowAddRx(false); resetRxForm(); }}>
                <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.rxFieldLabel}>Medication Name *</Text>
              <TouchableOpacity style={styles.medicinePickerBtn} onPress={openMedicinePicker}>
                {selectedMedicine ? (
                  <View style={styles.medicinePickerSelected}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.medicinePickerSelectedName}>
                        {selectedMedicine.generic_name}{selectedMedicine.strength ? ` ${selectedMedicine.strength}` : ''}
                      </Text>
                      {selectedMedicine.brand_name && (
                        <Text style={styles.medicinePickerSelectedBrand}>
                          {selectedMedicine.brand_name}
                          {selectedMedicine.dosage_form ? ` · ${selectedMedicine.dosage_form}` : ''}
                        </Text>
                      )}
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={18} color={AppColors.textSecondary} />
                  </View>
                ) : (
                  <View style={styles.medicinePickerPlaceholder}>
                    <MaterialCommunityIcons name="magnify" size={18} color={AppColors.textLight} />
                    <Text style={styles.medicinePickerPlaceholderText}>Search and select a medicine...</Text>
                    <MaterialCommunityIcons name="chevron-right" size={18} color={AppColors.textLight} />
                  </View>
                )}
              </TouchableOpacity>

              <FieldPickerBtn
                label="Dosage"
                required
                value={rxForm.dosage}
                placeholder="Select dosage..."
                onPress={() => setActivePicker('dosage')}
              />

              <FieldPickerBtn
                label="Frequency"
                required
                value={rxForm.frequency}
                placeholder="Select frequency..."
                onPress={() => setActivePicker('frequency')}
              />

              <FieldPickerBtn
                label="Duration"
                value={rxForm.duration}
                placeholder="Select duration..."
                onPress={() => setActivePicker('duration')}
              />

              <FieldPickerBtn
                label="Instructions"
                value={rxForm.instructions}
                placeholder="Select instructions..."
                onPress={() => setActivePicker('instructions')}
              />

              <TouchableOpacity style={styles.rxSaveBtn} onPress={addPrescription}>
                <MaterialCommunityIcons name="plus-circle" size={18} color={AppColors.white} />
                <Text style={styles.rxSaveBtnText}>Add to Prescriptions</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Option Picker Sheets ── */}
      <OptionPickerSheet
        visible={activePicker === 'dosage'}
        title="Select Dosage"
        options={DOSAGE_OPTIONS}
        selected={rxForm.dosage}
        onSelect={(v) => setRxForm((f) => ({ ...f, dosage: v }))}
        onClose={() => setActivePicker(null)}
      />
      <OptionPickerSheet
        visible={activePicker === 'frequency'}
        title="Select Frequency"
        options={FREQUENCY_OPTIONS}
        selected={rxForm.frequency}
        onSelect={(v) => setRxForm((f) => ({ ...f, frequency: v }))}
        onClose={() => setActivePicker(null)}
      />
      <OptionPickerSheet
        visible={activePicker === 'duration'}
        title="Select Duration"
        options={DURATION_OPTIONS}
        selected={rxForm.duration}
        onSelect={(v) => setRxForm((f) => ({ ...f, duration: v }))}
        onClose={() => setActivePicker(null)}
      />
      <OptionPickerSheet
        visible={activePicker === 'instructions'}
        title="Select Instructions"
        options={INSTRUCTION_OPTIONS}
        selected={rxForm.instructions}
        onSelect={(v) => setRxForm((f) => ({ ...f, instructions: v }))}
        onClose={() => setActivePicker(null)}
      />

      {/* ── Medicine Picker Modal ── */}
      <Modal visible={showMedicinePicker} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.pickerContainer, { paddingTop: insets.top + 10 }]}>
          <View style={styles.pickerHeader}>
            <TouchableOpacity onPress={() => setShowMedicinePicker(false)}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={AppColors.text} />
            </TouchableOpacity>
            <Text style={styles.pickerTitle}>Select Medicine</Text>
            <View style={{ width: 24 }} />
          </View>

          <View style={styles.pickerSearchBar}>
            <MaterialCommunityIcons name="magnify" size={18} color={AppColors.textSecondary} />
            <TextInput
              style={styles.pickerSearchInput}
              placeholder="Search by name or brand..."
              placeholderTextColor={AppColors.textLight}
              value={medicineSearch}
              onChangeText={onMedicineSearchChange}
              autoFocus
              clearButtonMode="while-editing"
            />
            {medicineLoading && <ActivityIndicator size="small" color={AppColors.primary} />}
          </View>

          <FlatList
            data={medicines}
            keyExtractor={keyExtractor}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 20 }}
            initialNumToRender={15}
            maxToRenderPerBatch={15}
            windowSize={5}
            removeClippedSubviews
            ListEmptyComponent={
              !medicineLoading ? (
                <View style={styles.pickerEmpty}>
                  <MaterialCommunityIcons
                    name={medicineError ? 'alert-circle-outline' : 'medical-bag'}
                    size={40}
                    color={medicineError ? AppColors.error : AppColors.textLight}
                  />
                  <Text style={[styles.pickerEmptyText, medicineError ? { color: AppColors.error } : null]}>
                    {medicineError ?? (medicineSearch ? `No results for "${medicineSearch}"` : 'Type a medicine name to search...')}
                  </Text>
                  {medicineError && (
                    <TouchableOpacity
                      style={styles.retryBtn}
                      onPress={() => searchMedicines(medicineSearch)}>
                      <Text style={styles.retryBtnText}>Tap to retry</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : null
            }
            renderItem={renderMedicineItem}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: { paddingHorizontal: 20, paddingVertical: 16, backgroundColor: AppColors.white },
  headerTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  headerSub: { fontSize: 13, color: AppColors.textSecondary, marginTop: 4 },

  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  emptyIconBg: {
    width: 80, height: 80, borderRadius: 24, backgroundColor: AppColors.surface,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: AppColors.text },
  emptySubtext: { fontSize: 14, color: AppColors.textSecondary, textAlign: 'center', paddingHorizontal: 40 },

  card: {
    backgroundColor: AppColors.white, borderRadius: 16, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: AppColors.border,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardIcon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: AppColors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  cardPatient: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  cardTime: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  cardReason: { fontSize: 12, color: AppColors.textLight, marginTop: 4, fontStyle: 'italic' },
  startConsultation: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    marginTop: 12, paddingVertical: 10, borderRadius: 10, backgroundColor: AppColors.surface,
  },
  startConsultationText: { fontSize: 14, fontWeight: '600', color: AppColors.primary },

  modalContainer: { flex: 1, backgroundColor: AppColors.white },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, marginBottom: 16,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: AppColors.text },

  patientInfo: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: AppColors.surface, padding: 14, borderRadius: 14, marginBottom: 12,
  },
  patientInfoIcon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: AppColors.white,
    alignItems: 'center', justifyContent: 'center',
  },
  patientInfoName: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  patientInfoDate: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  reasonBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FEF3C7', borderRadius: 10, padding: 10, marginBottom: 16,
  },
  reasonBannerText: { fontSize: 13, color: '#92400E', flex: 1 },

  fieldLabel: { fontSize: 14, fontWeight: '600', color: AppColors.text, marginTop: 16, marginBottom: 8 },
  textArea: {
    backgroundColor: AppColors.surface, borderRadius: 14,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, color: AppColors.text,
    borderWidth: 1, borderColor: AppColors.border, textAlignVertical: 'top', minHeight: 90,
  },

  rxSectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addRxBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: AppColors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
  },
  addRxBtnText: { color: AppColors.white, fontSize: 13, fontWeight: '600' },
  noRxMsg: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: AppColors.surface, borderRadius: 12, padding: 14,
  },
  noRxMsgText: { fontSize: 13, color: AppColors.textSecondary, flex: 1 },

  rxPreviewCard: {
    backgroundColor: AppColors.surface, borderRadius: 12, padding: 12, marginBottom: 8,
    borderWidth: 1, borderColor: AppColors.border,
  },
  rxPreviewRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rxPreviewName: { fontSize: 14, fontWeight: '600', color: AppColors.text, flex: 1 },
  rxPreviewForm: { fontSize: 12, color: AppColors.primary, marginTop: 2, paddingLeft: 24, textTransform: 'capitalize' },
  rxPreviewDetail: { fontSize: 13, color: AppColors.textSecondary, marginTop: 4, paddingLeft: 24 },
  rxPreviewInstr: { fontSize: 12, color: AppColors.textLight, marginTop: 2, paddingLeft: 24, fontStyle: 'italic' },

  nextBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: AppColors.primary, paddingVertical: 16, borderRadius: 14, marginTop: 24,
  },
  nextBtnText: { color: AppColors.white, fontSize: 16, fontWeight: '700' },

  reviewCard: {
    backgroundColor: AppColors.surface, borderRadius: 16, padding: 20, marginTop: 8,
    borderWidth: 1, borderColor: AppColors.border,
  },
  reviewTitle: { fontSize: 16, fontWeight: '700', color: AppColors.text, marginBottom: 14 },
  reviewSection: {
    marginBottom: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: AppColors.border,
  },
  reviewLabel: { fontSize: 12, fontWeight: '600', color: AppColors.textLight, marginBottom: 4 },
  reviewValue: { fontSize: 14, color: AppColors.text, lineHeight: 20 },
  reviewRxItem: { backgroundColor: AppColors.white, borderRadius: 10, padding: 10, marginTop: 6 },
  reviewRxName: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  reviewRxDetail: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  infoBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#E0F2FE', borderRadius: 12, padding: 14, marginTop: 16,
  },
  infoBarText: { fontSize: 13, color: '#0369A1', flex: 1, lineHeight: 18 },
  submitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: AppColors.primary, paddingVertical: 16, borderRadius: 14, marginTop: 20,
  },
  submitBtnText: { color: AppColors.white, fontSize: 17, fontWeight: '700' },

  rxModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  rxModalContent: {
    backgroundColor: AppColors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 20, maxHeight: '85%',
  },
  rxModalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16,
  },
  rxModalTitle: { fontSize: 18, fontWeight: '700', color: AppColors.text },
  rxFieldLabel: { fontSize: 13, fontWeight: '600', color: AppColors.text, marginTop: 12, marginBottom: 6 },
  rxInput: {
    backgroundColor: AppColors.surface, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: AppColors.text,
    borderWidth: 1, borderColor: AppColors.border,
  },
  rxInputRow: { flexDirection: 'row', gap: 10 },

  // Field picker button (replaces TextInput for predefined options)
  fieldPickerBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: AppColors.surface, borderRadius: 12, borderWidth: 1,
    borderColor: AppColors.border, paddingHorizontal: 14, paddingVertical: 14,
  },
  fieldPickerText: { fontSize: 15, color: AppColors.text, flex: 1 },
  fieldPickerPlaceholder: { color: AppColors.textLight },

  // Option picker bottom sheet
  optionOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  optionSheet: {
    backgroundColor: AppColors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32, maxHeight: '60%',
  },
  optionSheetHandle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: AppColors.border,
    alignSelf: 'center', marginBottom: 14,
  },
  optionSheetTitle: { fontSize: 16, fontWeight: '700', color: AppColors.text, marginBottom: 12 },
  optionItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: AppColors.border,
  },
  optionItemSelected: { backgroundColor: `${AppColors.primary}10`, marginHorizontal: -20, paddingHorizontal: 20 },
  optionItemText: { fontSize: 15, color: AppColors.text, flex: 1 },
  optionItemTextSelected: { color: AppColors.primary, fontWeight: '600' },
  rxSaveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: AppColors.primary, paddingVertical: 14, borderRadius: 14, marginTop: 20,
  },
  rxSaveBtnText: { color: AppColors.white, fontSize: 15, fontWeight: '700' },

  medicinePickerBtn: {
    backgroundColor: AppColors.surface, borderRadius: 12, borderWidth: 1, borderColor: AppColors.border,
    paddingHorizontal: 14, paddingVertical: 14,
  },
  medicinePickerSelected: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  medicinePickerSelectedName: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  medicinePickerSelectedBrand: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2, textTransform: 'capitalize' },
  medicinePickerPlaceholder: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  medicinePickerPlaceholderText: { flex: 1, fontSize: 15, color: AppColors.textLight },

  pickerContainer: { flex: 1, backgroundColor: AppColors.white },
  pickerHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, marginBottom: 12,
  },
  pickerTitle: { fontSize: 20, fontWeight: '700', color: AppColors.text },
  pickerSearchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: AppColors.surface, borderRadius: 14, borderWidth: 1, borderColor: AppColors.border,
    marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 14, paddingVertical: 12,
  },
  pickerSearchInput: { flex: 1, fontSize: 15, color: AppColors.text },
  pickerEmpty: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  pickerEmptyText: { fontSize: 14, color: AppColors.textSecondary, textAlign: 'center', paddingHorizontal: 20 },
  retryBtn: {
    marginTop: 8, paddingHorizontal: 20, paddingVertical: 10,
    borderRadius: 10, borderWidth: 1, borderColor: AppColors.error,
  },
  retryBtnText: { fontSize: 13, color: AppColors.error, fontWeight: '600' },

  medicineItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 14, paddingHorizontal: 4,
  },
  medicineItemIcon: {
    width: 38, height: 38, borderRadius: 10, backgroundColor: AppColors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  medicineItemGeneric: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  medicineItemBrand: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2, textTransform: 'capitalize' },
  medicineItemPrice: { fontSize: 13, color: AppColors.primary, fontWeight: '600', marginRight: 4 },
  separator: { height: 1, backgroundColor: AppColors.border, marginLeft: 50 },
});
