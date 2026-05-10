import { MaterialCommunityIcons } from '@expo/vector-icons';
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
import { useAuth } from '@/context/AuthContext';
import * as api from '@/services/api';
import type { Appointment, MedicalRecord } from '@/types';

export default function DoctorPrescriptions() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<number | null>(null);

  // Prescription form
  const [medicationName, setMedicationName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('');
  const [duration, setDuration] = useState('');
  const [instructions, setInstructions] = useState('');

  const loadData = useCallback(async () => {
    try {
      const data = await api.getAppointments();
      const completed = data.filter((a) => a.status === 'Completed');
      setAppointments(completed);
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

  const openCreateForPatient = async (patientId: number) => {
    try {
      const recs = await api.getPatientMedicalRecords(patientId);
      setRecords(recs);
      if (recs.length > 0) {
        setSelectedRecord(recs[0].record_id);
      }
      setShowCreate(true);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const handleCreate = async () => {
    if (!selectedRecord || !medicationName || !dosage || !frequency) {
      Alert.alert('Error', 'Please fill in medication name, dosage, and frequency.');
      return;
    }
    setLoading(true);
    try {
      await api.createPrescription({
        record_id: selectedRecord,
        medication_name: medicationName,
        dosage,
        frequency,
        duration: duration || undefined,
        instructions: instructions || undefined,
      });
      Alert.alert('Success', 'Prescription created successfully.');
      setShowCreate(false);
      resetForm();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setMedicationName('');
    setDosage('');
    setFrequency('');
    setDuration('');
    setInstructions('');
    setSelectedRecord(null);
    setRecords([]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Prescriptions</Text>
        <Text style={styles.headerSub}>Create prescriptions for completed consultations</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />}>
        {appointments.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="medical-bag" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyTitle}>No Completed Consultations</Text>
            <Text style={styles.emptySubtext}>
              Complete a consultation first to create prescriptions.
            </Text>
          </View>
        ) : (
          appointments.map((apt) => (
            <View key={apt.appointment_id} style={styles.card}>
              <View style={styles.cardRow}>
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons name="account" size={20} color={AppColors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardPatient}>
                    {apt.patient?.full_name || apt.patient_name || 'Patient'}
                  </Text>
                  <Text style={styles.cardDate}>
                    {apt.appointment_date} at {apt.appointment_time}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.createBtn}
                onPress={() => openCreateForPatient(apt.patient_id)}>
                <MaterialCommunityIcons name="plus-circle-outline" size={18} color={AppColors.white} />
                <Text style={styles.createBtnText}>Create Prescription</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      {/* Create Prescription Modal */}
      <Modal visible={showCreate} animationType="slide" presentationStyle="pageSheet">
        <ScrollView
          style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled">
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>New Prescription</Text>
            <TouchableOpacity onPress={() => { setShowCreate(false); resetForm(); }}>
              <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
            </TouchableOpacity>
          </View>

          {records.length > 1 && (
            <>
              <Text style={styles.fieldLabel}>Select Medical Record</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {records.map((rec) => (
                  <TouchableOpacity
                    key={rec.record_id}
                    style={[
                      styles.recordChip,
                      selectedRecord === rec.record_id && styles.recordChipActive,
                    ]}
                    onPress={() => setSelectedRecord(rec.record_id)}>
                    <Text
                      style={[
                        styles.recordChipText,
                        selectedRecord === rec.record_id && styles.recordChipTextActive,
                      ]}>
                      {(rec.patient_name || 'Patient')} - {rec.diagnosis.substring(0, 30)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          <Text style={styles.fieldLabel}>Medication Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Paracetamol 500mg"
            placeholderTextColor={AppColors.textLight}
            value={medicationName}
            onChangeText={setMedicationName}
          />

          <Text style={styles.fieldLabel}>Dosage *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., 1 tablet"
            placeholderTextColor={AppColors.textLight}
            value={dosage}
            onChangeText={setDosage}
          />

          <Text style={styles.fieldLabel}>Frequency *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., 3 times daily"
            placeholderTextColor={AppColors.textLight}
            value={frequency}
            onChangeText={setFrequency}
          />

          <Text style={styles.fieldLabel}>Duration</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., 5 days"
            placeholderTextColor={AppColors.textLight}
            value={duration}
            onChangeText={setDuration}
          />

          <Text style={styles.fieldLabel}>Special Instructions</Text>
          <TextInput
            style={[styles.input, { minHeight: 80 }]}
            placeholder="e.g., Take after meals"
            placeholderTextColor={AppColors.textLight}
            value={instructions}
            onChangeText={setInstructions}
            multiline
          />

          <TouchableOpacity
            style={[styles.submitBtn, loading && { opacity: 0.7 }]}
            onPress={handleCreate}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color={AppColors.white} />
            ) : (
              <Text style={styles.submitBtnText}>Create Prescription</Text>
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
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: AppColors.white,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  headerSub: { fontSize: 13, color: AppColors.textSecondary, marginTop: 4 },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: AppColors.text },
  emptySubtext: { fontSize: 14, color: AppColors.textSecondary, textAlign: 'center' },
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
  cardDate: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppColors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 12,
  },
  createBtnText: { color: AppColors.white, fontSize: 14, fontWeight: '600' },

  // Modal
  modalContainer: { flex: 1, backgroundColor: AppColors.white, paddingHorizontal: 20 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
    marginTop: 16,
    marginBottom: 8,
  },
  input: {
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: AppColors.text,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  recordChip: {
    backgroundColor: AppColors.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginRight: 10,
    borderWidth: 1.5,
    borderColor: AppColors.border,
  },
  recordChipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  recordChipText: { fontSize: 13, fontWeight: '600', color: AppColors.text },
  recordChipTextActive: { color: AppColors.white },
  submitBtn: {
    backgroundColor: AppColors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  submitBtnText: { color: AppColors.white, fontSize: 17, fontWeight: '700' },
});
