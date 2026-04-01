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

  const loadData = useCallback(async () => {
    try {
      const data = await api.getAppointments();
      // Show confirmed appointments that are ready for consultation
      const confirmed = data.filter(
        (a) => a.status === 'Confirmed' || a.status === 'Pending'
      );
      setAppointments(confirmed);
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
      await api.createMedicalRecord({
        patient_id: selectedApt.patient_id,
        appointment_id: selectedApt.appointment_id,
        diagnosis: diagnosis.trim(),
        symptoms: symptoms.trim() || undefined,
        treatment: treatment.trim() || undefined,
      });
      Alert.alert('Success', 'Consultation recorded successfully.');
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
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Consultation</Text>
        <Text style={styles.headerSub}>Record medical consultations</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />}>
        {appointments.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="clipboard-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyTitle}>No Pending Consultations</Text>
            <Text style={styles.emptySubtext}>
              Confirmed appointments will appear here.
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
                    {apt.patient?.full_name || `Patient #${apt.patient_id}`}
                  </Text>
                  <Text style={styles.cardTime}>
                    {apt.appointment_date} at {apt.appointment_time}
                  </Text>
                  {apt.reason && (
                    <Text style={styles.cardReason}>Reason: {apt.reason}</Text>
                  )}
                </View>
                <StatusBadge status={apt.status} />
              </View>
              <View style={styles.startConsultation}>
                <Text style={styles.startConsultationText}>Start Consultation</Text>
                <Ionicons name="arrow-forward" size={16} color={AppColors.primary} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Consultation Modal */}
      <Modal visible={!!selectedApt} animationType="slide" presentationStyle="pageSheet">
        <ScrollView
          style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled">
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Record Consultation</Text>
            <TouchableOpacity onPress={() => { setSelectedApt(null); resetForm(); }}>
              <Ionicons name="close" size={24} color={AppColors.text} />
            </TouchableOpacity>
          </View>

          {selectedApt && (
            <View style={styles.patientInfo}>
              <View style={styles.patientInfoIcon}>
                <Ionicons name="person" size={20} color={AppColors.primary} />
              </View>
              <View>
                <Text style={styles.patientInfoName}>
                  {selectedApt.patient?.full_name || `Patient #${selectedApt.patient_id}`}
                </Text>
                <Text style={styles.patientInfoDate}>
                  {selectedApt.appointment_date} at {selectedApt.appointment_time}
                </Text>
              </View>
            </View>
          )}

          <Text style={styles.fieldLabel}>Symptoms</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Describe patient's symptoms"
            placeholderTextColor={AppColors.textLight}
            value={symptoms}
            onChangeText={setSymptoms}
            multiline
            numberOfLines={3}
          />

          <Text style={styles.fieldLabel}>Diagnosis *</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Enter diagnosis"
            placeholderTextColor={AppColors.textLight}
            value={diagnosis}
            onChangeText={setDiagnosis}
            multiline
            numberOfLines={3}
          />

          <Text style={styles.fieldLabel}>Treatment Plan</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Describe treatment plan"
            placeholderTextColor={AppColors.textLight}
            value={treatment}
            onChangeText={setTreatment}
            multiline
            numberOfLines={3}
          />

          <TouchableOpacity
            style={[styles.submitBtn, loading && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color={AppColors.white} />
            ) : (
              <Text style={styles.submitBtnText}>Save Consultation</Text>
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
  emptySubtext: { fontSize: 14, color: AppColors.textSecondary },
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
  modalContainer: { flex: 1, backgroundColor: AppColors.white, paddingHorizontal: 20 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  patientInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AppColors.surface,
    padding: 14,
    borderRadius: 14,
    marginBottom: 20,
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
  submitBtn: {
    backgroundColor: AppColors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  submitBtnText: { color: AppColors.white, fontSize: 17, fontWeight: '700' },
});
