import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import * as api from '@/services/api';
import type { Appointment, MedicalRecord, Prescription } from '@/types';

interface PatientSummary {
  patient_id: number;
  full_name: string;
  lastVisit: string;
  visitCount: number;
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-MY', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function DoctorPatients() {
  const insets = useSafeAreaInsets();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Detail modal
  const [showDetail, setShowDetail] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<PatientSummary | null>(null);
  const [patientRecords, setPatientRecords] = useState<MedicalRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  // Record detail modal
  const [showRecordDetail, setShowRecordDetail] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);

  const loadData = useCallback(async () => {
    try {
      const data = await api.getAppointments();
      setAppointments(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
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

  // Build unique patient list from appointments
  const patientMap = new Map<number, PatientSummary>();
  appointments.forEach((apt) => {
    const pid = apt.patient_id;
    const existing = patientMap.get(pid);
    if (!existing) {
      patientMap.set(pid, {
        patient_id: pid,
        full_name: apt.patient?.full_name || apt.patient_name || 'Patient',
        lastVisit: apt.appointment_date,
        visitCount: 1,
      });
    } else {
      existing.visitCount++;
      if (apt.appointment_date > existing.lastVisit) {
        existing.lastVisit = apt.appointment_date;
      }
    }
  });
  const patients = Array.from(patientMap.values()).sort((a, b) =>
    b.lastVisit.localeCompare(a.lastVisit)
  );

  const filteredPatients = search.trim()
    ? patients.filter((p) =>
        p.full_name.toLowerCase().includes(search.toLowerCase())
      )
    : patients;

  const openPatientDetail = async (patient: PatientSummary) => {
    setSelectedPatient(patient);
    setShowDetail(true);
    setLoadingRecords(true);
    try {
      const records = await api.getPatientMedicalRecords(patient.patient_id);
      setPatientRecords(records);
    } catch {
      setPatientRecords([]);
    } finally {
      setLoadingRecords(false);
    }
  };

  const openRecordDetail = (record: MedicalRecord) => {
    setSelectedRecord(record);
    setShowRecordDetail(true);
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={AppColors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Patients</Text>
        <Text style={styles.headerSub}>View your patient records</Text>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <View style={styles.searchInput}>
          <MaterialCommunityIcons name="magnify" size={18} color={AppColors.textLight} />
          <TextInput
            style={styles.searchField}
            placeholder="Search patients..."
            placeholderTextColor={AppColors.textLight}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color={AppColors.textLight} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />
        }>
        {filteredPatients.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="account-group-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyTitle}>
              {search ? 'No patients found' : 'No patients yet'}
            </Text>
            <Text style={styles.emptySubtext}>
              {search
                ? 'Try a different search term'
                : 'Patients will appear here after appointments.'}
            </Text>
          </View>
        ) : (
          filteredPatients.map((p) => (
            <TouchableOpacity
              key={p.patient_id}
              style={styles.patientCard}
              activeOpacity={0.7}
              onPress={() => openPatientDetail(p)}>
              <View style={styles.patientAvatar}>
                <MaterialCommunityIcons name="account" size={22} color={AppColors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.patientName}>{p.full_name}</Text>
                <View style={styles.patientMeta}>
                  <Text style={styles.patientMetaText}>
                    {p.visitCount} visit{p.visitCount !== 1 ? 's' : ''}
                  </Text>
                  <View style={styles.metaDot} />
                  <Text style={styles.patientMetaText}>
                    Last: {formatDate(p.lastVisit)}
                  </Text>
                </View>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={AppColors.textLight} />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Patient Detail Modal */}
      <Modal visible={showDetail} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowDetail(false)}>
              <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Patient Records</Text>
            <View style={{ width: 24 }} />
          </View>

          {selectedPatient && (
            <View style={styles.patientBanner}>
              <View style={styles.bannerAvatar}>
                <MaterialCommunityIcons name="account" size={24} color={AppColors.primary} />
              </View>
              <View>
                <Text style={styles.bannerName}>{selectedPatient.full_name}</Text>
                <Text style={styles.bannerMeta}>
                  {selectedPatient.visitCount} visit{selectedPatient.visitCount !== 1 ? 's' : ''} | Last visit: {formatDate(selectedPatient.lastVisit)}
                </Text>
              </View>
            </View>
          )}

          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
            {loadingRecords ? (
              <View style={styles.centered}>
                <ActivityIndicator size="large" color={AppColors.primary} />
                <Text style={styles.loadingText}>Loading records...</Text>
              </View>
            ) : patientRecords.length === 0 ? (
              <View style={styles.emptyState}>
                <MaterialCommunityIcons name="file-document-outline" size={40} color={AppColors.textLight} />
                <Text style={styles.emptyTitle}>No Medical Records</Text>
                <Text style={styles.emptySubtext}>
                  No consultation records found for this patient.
                </Text>
              </View>
            ) : (
              patientRecords.map((record) => (
                <TouchableOpacity
                  key={record.record_id}
                  style={styles.recordCard}
                  activeOpacity={0.7}
                  onPress={() => openRecordDetail(record)}>
                  <View style={styles.recordHeader}>
                    <View style={styles.recordIconBg}>
                      <MaterialCommunityIcons name="file-document" size={18} color={AppColors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.recordDiagnosis} numberOfLines={1}>
                        {record.diagnosis}
                      </Text>
                      <Text style={styles.recordDate}>{formatDate(record.created_at)}</Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={18} color={AppColors.textLight} />
                  </View>
                  {record.symptoms && (
                    <Text style={styles.recordPreview} numberOfLines={2}>
                      Symptoms: {record.symptoms}
                    </Text>
                  )}
                  {record.prescriptions && record.prescriptions.length > 0 && (
                    <View style={styles.recordRxCount}>
                      <MaterialCommunityIcons name="medical-bag" size={12} color={AppColors.primary} />
                      <Text style={styles.recordRxCountText}>
                        {record.prescriptions.length} medication{record.prescriptions.length > 1 ? 's' : ''}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Record Detail Modal */}
      <Modal visible={showRecordDetail} animationType="slide" presentationStyle="pageSheet">
        <ScrollView
          style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}
          contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 20 }}>
          <View style={[styles.modalHeader, { paddingHorizontal: 0 }]}>
            <TouchableOpacity onPress={() => setShowRecordDetail(false)}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={AppColors.text} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Record Details</Text>
            <View style={{ width: 24 }} />
          </View>

          {selectedRecord && (
            <>
              <Text style={styles.detailDate}>{formatDate(selectedRecord.created_at)}</Text>

              <View style={styles.detailSection}>
                <View style={styles.detailSectionHeader}>
                  <View style={[styles.detailIconBg, { backgroundColor: '#E0F2FE' }]}>
                    <MaterialCommunityIcons name="magnify" size={18} color="#0369A1" />
                  </View>
                  <Text style={styles.detailSectionTitle}>Diagnosis</Text>
                </View>
                <View style={styles.detailContent}>
                  <Text style={styles.detailText}>{selectedRecord.diagnosis}</Text>
                </View>
              </View>

              {selectedRecord.symptoms && (
                <View style={styles.detailSection}>
                  <View style={styles.detailSectionHeader}>
                    <View style={[styles.detailIconBg, { backgroundColor: '#FEF3C7' }]}>
                      <MaterialCommunityIcons name="dumbbell" size={18} color="#B45309" />
                    </View>
                    <Text style={styles.detailSectionTitle}>Symptoms</Text>
                  </View>
                  <View style={styles.detailContent}>
                    <Text style={styles.detailText}>{selectedRecord.symptoms}</Text>
                  </View>
                </View>
              )}

              {selectedRecord.treatment && (
                <View style={styles.detailSection}>
                  <View style={styles.detailSectionHeader}>
                    <View style={[styles.detailIconBg, { backgroundColor: '#D1FAE5' }]}>
                      <MaterialCommunityIcons name="medical-bag" size={18} color="#047857" />
                    </View>
                    <Text style={styles.detailSectionTitle}>Treatment</Text>
                  </View>
                  <View style={styles.detailContent}>
                    <Text style={styles.detailText}>{selectedRecord.treatment}</Text>
                  </View>
                </View>
              )}

              {selectedRecord.prescriptions && selectedRecord.prescriptions.length > 0 && (
                <View style={styles.detailSection}>
                  <View style={styles.detailSectionHeader}>
                    <View style={[styles.detailIconBg, { backgroundColor: '#ECFEFF' }]}>
                      <MaterialCommunityIcons name="medical-bag" size={18} color={AppColors.primary} />
                    </View>
                    <Text style={styles.detailSectionTitle}>Prescriptions</Text>
                  </View>
                  {selectedRecord.prescriptions.map((rx: Prescription) => (
                    <View key={rx.prescription_id} style={styles.rxCard}>
                      <Text style={styles.rxName}>{rx.medication_name}</Text>
                      <View style={styles.rxRow}>
                        <View style={styles.rxTag}>
                          <Text style={styles.rxTagLabel}>Dosage</Text>
                          <Text style={styles.rxTagValue}>{rx.dosage}</Text>
                        </View>
                        <View style={styles.rxTag}>
                          <Text style={styles.rxTagLabel}>Frequency</Text>
                          <Text style={styles.rxTagValue}>{rx.frequency}</Text>
                        </View>
                        {rx.duration && (
                          <View style={styles.rxTag}>
                            <Text style={styles.rxTagLabel}>Duration</Text>
                            <Text style={styles.rxTagValue}>{rx.duration}</Text>
                          </View>
                        )}
                      </View>
                      {rx.instructions && (
                        <View style={styles.rxInstructions}>
                          <MaterialCommunityIcons name="information-outline" size={14} color={AppColors.primary} />
                          <Text style={styles.rxInstructionsText}>{rx.instructions}</Text>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  centered: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  loadingText: { fontSize: 14, color: AppColors.textSecondary, marginTop: 12 },

  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: AppColors.white,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  headerSub: { fontSize: 13, color: AppColors.textSecondary, marginTop: 4 },

  // Search
  searchRow: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: AppColors.white,
  },
  searchInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  searchField: {
    flex: 1,
    fontSize: 15,
    color: AppColors.text,
  },

  // Empty state
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: AppColors.text },
  emptySubtext: { fontSize: 14, color: AppColors.textSecondary, textAlign: 'center', paddingHorizontal: 40 },

  // Patient cards
  patientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
    gap: 12,
  },
  patientAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patientName: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  patientMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    gap: 6,
  },
  patientMetaText: { fontSize: 12, color: AppColors.textSecondary },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: AppColors.textLight,
  },

  // Modal
  modalContainer: { flex: 1, backgroundColor: AppColors.white },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: AppColors.text },

  // Patient banner
  patientBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: AppColors.surface,
    marginHorizontal: 20,
    padding: 16,
    borderRadius: 14,
  },
  bannerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerName: { fontSize: 16, fontWeight: '700', color: AppColors.text },
  bannerMeta: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },

  // Record cards
  recordCard: {
    backgroundColor: AppColors.background,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  recordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recordIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordDiagnosis: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  recordDate: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  recordPreview: {
    fontSize: 13,
    color: AppColors.textSecondary,
    marginTop: 8,
    paddingLeft: 46,
    fontStyle: 'italic',
  },
  recordRxCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingLeft: 46,
  },
  recordRxCountText: { fontSize: 12, fontWeight: '600', color: AppColors.primary },

  // Detail view
  detailDate: {
    fontSize: 14,
    color: AppColors.textSecondary,
    marginBottom: 16,
  },
  detailSection: { marginBottom: 20 },
  detailSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  detailIconBg: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailSectionTitle: { fontSize: 16, fontWeight: '700', color: AppColors.text },
  detailContent: {
    backgroundColor: AppColors.background,
    borderRadius: 12,
    padding: 14,
    marginLeft: 44,
  },
  detailText: { fontSize: 14, color: AppColors.text, lineHeight: 22 },

  // Rx cards
  rxCard: {
    backgroundColor: AppColors.background,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    marginLeft: 44,
  },
  rxName: { fontSize: 15, fontWeight: '600', color: AppColors.text, marginBottom: 8 },
  rxRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rxTag: {
    backgroundColor: AppColors.white,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  rxTagLabel: { fontSize: 10, color: AppColors.textLight },
  rxTagValue: { fontSize: 13, fontWeight: '600', color: AppColors.text, marginTop: 1 },
  rxInstructions: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 10,
    backgroundColor: AppColors.surface,
    borderRadius: 8,
    padding: 10,
  },
  rxInstructionsText: { fontSize: 13, color: AppColors.text, flex: 1, lineHeight: 18 },
});
