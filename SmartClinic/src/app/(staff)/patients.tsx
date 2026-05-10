import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import * as api from '@/services/api';
import type { Patient, MedicalRecord } from '@/types';

export default function StaffPatients() {
  const insets = useSafeAreaInsets();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Detail modal
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);

  // Record detail modal
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);

  const loadData = useCallback(async () => {
    try {
      const data = await api.getPatients();
      setPatients(data);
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

  const openPatientDetail = async (patient: Patient) => {
    setSelectedPatient(patient);
    setRecords([]);
    setRecordsLoading(true);
    try {
      const recs = await api.getPatientMedicalRecords(patient.patient_id);
      setRecords(recs);
    } catch {
      // ignore
    } finally {
      setRecordsLoading(false);
    }
  };

  const filtered = patients.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return p.full_name.toLowerCase().includes(q);
  });

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const calculateAge = (dob: string) => {
    try {
      const birth = new Date(dob);
      const today = new Date();
      let age = today.getFullYear() - birth.getFullYear();
      const m = today.getMonth() - birth.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
      return age;
    } catch {
      return null;
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Patients</Text>
        <Text style={styles.headerCount}>{patients.length} registered</Text>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={18} color={AppColors.textLight} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search patients by name..."
            placeholderTextColor={AppColors.textLight}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color={AppColors.textLight} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Patient List */}
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />
        }>
        {loading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="large" color={AppColors.primary} />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="account-group-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyText}>
              {search ? 'No patients match your search' : 'No patients registered yet'}
            </Text>
          </View>
        ) : (
          filtered.map((patient) => {
            const age = calculateAge(patient.date_of_birth);
            return (
              <TouchableOpacity
                key={patient.patient_id}
                style={styles.card}
                onPress={() => openPatientDetail(patient)}
                activeOpacity={0.7}>
                <View style={styles.cardRow}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>
                      {patient.full_name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardName}>{patient.full_name}</Text>
                    <View style={styles.cardMeta}>
                      {patient.gender && (
                        <View style={styles.metaChip}>
                          <MaterialCommunityIcons
                            name={patient.gender === 'Male' ? 'gender-male' : patient.gender === 'Female' ? 'gender-female' : 'person'}
                            size={12}
                            color={AppColors.textSecondary}
                          />
                          <Text style={styles.metaText}>{patient.gender}</Text>
                        </View>
                      )}
                      {age !== null && (
                        <View style={styles.metaChip}>
                          <Text style={styles.metaText}>{age} yrs</Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={18} color={AppColors.textLight} />
                </View>
                {patient.date_of_birth && (
                  <Text style={styles.cardDob}>
                    DOB: {formatDate(patient.date_of_birth)}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Patient Detail Modal */}
      <Modal
        visible={!!selectedPatient}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedPatient(null)}>
        <View style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Patient Details</Text>
            <TouchableOpacity onPress={() => setSelectedPatient(null)}>
              <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
            </TouchableOpacity>
          </View>

          {selectedPatient && (
            <ScrollView
              contentContainerStyle={{ paddingBottom: 40 }}
              showsVerticalScrollIndicator={false}>
              {/* Patient Info Card */}
              <View style={styles.infoCard}>
                <View style={styles.infoAvatarCircle}>
                  <Text style={styles.infoAvatarText}>
                    {selectedPatient.full_name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.infoName}>{selectedPatient.full_name}</Text>
                <View style={styles.infoDetails}>
                  {selectedPatient.gender && (
                    <View style={styles.infoChip}>
                      <MaterialCommunityIcons name="account-outline" size={14} color={AppColors.primary} />
                      <Text style={styles.infoChipText}>{selectedPatient.gender}</Text>
                    </View>
                  )}
                  {selectedPatient.date_of_birth && (
                    <View style={styles.infoChip}>
                      <MaterialCommunityIcons name="calendar-outline" size={14} color={AppColors.primary} />
                      <Text style={styles.infoChipText}>
                        {formatDate(selectedPatient.date_of_birth)}
                        {calculateAge(selectedPatient.date_of_birth) !== null &&
                          ` (${calculateAge(selectedPatient.date_of_birth)} yrs)`}
                      </Text>
                    </View>
                  )}
                  {selectedPatient.address && (
                    <View style={styles.infoChip}>
                      <MaterialCommunityIcons name="map-marker-outline" size={14} color={AppColors.primary} />
                      <Text style={styles.infoChipText}>{selectedPatient.address}</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Medical Records */}
              <Text style={styles.sectionTitle}>
                Medical Records ({records.length})
              </Text>

              {recordsLoading ? (
                <ActivityIndicator
                  size="small"
                  color={AppColors.primary}
                  style={{ marginTop: 20 }}
                />
              ) : records.length === 0 ? (
                <View style={styles.emptyRecords}>
                  <MaterialCommunityIcons name="file-document-outline" size={36} color={AppColors.textLight} />
                  <Text style={styles.emptyRecordsText}>No medical records found</Text>
                </View>
              ) : (
                records.map((record) => (
                  <TouchableOpacity
                    key={record.record_id}
                    style={styles.recordCard}
                    onPress={() => setSelectedRecord(record)}
                    activeOpacity={0.7}>
                    <View style={styles.recordRow}>
                      <View style={styles.recordIcon}>
                        <MaterialCommunityIcons name="medical-bag" size={18} color={AppColors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.recordDiagnosis} numberOfLines={1}>
                          {record.diagnosis}
                        </Text>
                        {record.symptoms && (
                          <Text style={styles.recordSub} numberOfLines={1}>
                            Symptoms: {record.symptoms}
                          </Text>
                        )}
                        <Text style={styles.recordDate}>{formatDate(record.created_at)}</Text>
                      </View>
                      <View style={styles.rxBadge}>
                        <MaterialCommunityIcons name="medical-bag" size={12} color={AppColors.primary} />
                        <Text style={styles.rxCount}>
                          {record.prescriptions?.length || 0}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          )}
        </View>
      </Modal>

      {/* Record Detail Modal */}
      <Modal
        visible={!!selectedRecord}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedRecord(null)}>
        <View style={styles.recordOverlay}>
          <View style={[styles.recordDetailContent, { maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Record Details</Text>
              <TouchableOpacity onPress={() => setSelectedRecord(null)}>
                <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
              </TouchableOpacity>
            </View>

            {selectedRecord && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={[styles.detailSection, { backgroundColor: '#EFF6FF' }]}>
                  <Text style={styles.detailSectionLabel}>Diagnosis</Text>
                  <Text style={styles.detailSectionText}>{selectedRecord.diagnosis}</Text>
                </View>

                {selectedRecord.symptoms && (
                  <View style={[styles.detailSection, { backgroundColor: '#FFFBEB' }]}>
                    <Text style={styles.detailSectionLabel}>Symptoms</Text>
                    <Text style={styles.detailSectionText}>{selectedRecord.symptoms}</Text>
                  </View>
                )}

                {selectedRecord.treatment && (
                  <View style={[styles.detailSection, { backgroundColor: '#F0FDF4' }]}>
                    <Text style={styles.detailSectionLabel}>Treatment</Text>
                    <Text style={styles.detailSectionText}>{selectedRecord.treatment}</Text>
                  </View>
                )}

                {selectedRecord.prescriptions && selectedRecord.prescriptions.length > 0 && (
                  <View style={{ marginTop: 12 }}>
                    <Text style={styles.detailSectionLabel}>
                      Prescriptions ({selectedRecord.prescriptions.length})
                    </Text>
                    {selectedRecord.prescriptions.map((rx) => (
                      <View key={rx.prescription_id} style={styles.rxCard}>
                        <Text style={styles.rxName}>{rx.medication_name}</Text>
                        <Text style={styles.rxInfo}>
                          {rx.dosage} - {rx.frequency}
                        </Text>
                        {rx.duration && (
                          <Text style={styles.rxInfo}>Duration: {rx.duration}</Text>
                        )}
                        {rx.instructions && (
                          <Text style={styles.rxInstructions}>{rx.instructions}</Text>
                        )}
                      </View>
                    ))}
                  </View>
                )}

                <Text style={styles.recordDateDetail}>
                  Recorded: {formatDate(selectedRecord.created_at)}
                </Text>
              </ScrollView>
            )}
          </View>
        </View>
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
  headerCount: { fontSize: 14, color: AppColors.textSecondary },
  searchContainer: {
    backgroundColor: AppColors.white,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: AppColors.text,
    padding: 0,
  },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: AppColors.textSecondary, textAlign: 'center' },
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: AppColors.primary,
  },
  cardName: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  cardMeta: { flexDirection: 'row', gap: 8, marginTop: 4 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: { fontSize: 12, color: AppColors.textSecondary },
  cardDob: {
    fontSize: 12,
    color: AppColors.textLight,
    marginTop: 8,
    marginLeft: 56,
  },

  // Modal
  modalContainer: { flex: 1, backgroundColor: AppColors.white, paddingHorizontal: 20 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },

  // Info Card
  infoCard: {
    backgroundColor: AppColors.surface,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  infoAvatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  infoAvatarText: {
    fontSize: 26,
    fontWeight: '700',
    color: AppColors.primary,
  },
  infoName: { fontSize: 20, fontWeight: '700', color: AppColors.text, marginBottom: 12 },
  infoDetails: { gap: 8, width: '100%' },
  infoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AppColors.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  infoChipText: { fontSize: 14, color: AppColors.text },

  // Records
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 12,
  },
  emptyRecords: {
    alignItems: 'center',
    paddingVertical: 30,
    gap: 8,
  },
  emptyRecordsText: { fontSize: 14, color: AppColors.textSecondary },
  recordCard: {
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  recordIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordDiagnosis: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  recordSub: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  recordDate: { fontSize: 11, color: AppColors.textLight, marginTop: 4 },
  rxBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  rxCount: { fontSize: 12, fontWeight: '700', color: AppColors.primary },

  // Record Detail Modal
  recordOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  recordDetailContent: {
    backgroundColor: AppColors.white,
    borderRadius: 20,
    padding: 20,
  },
  detailSection: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  detailSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  detailSectionText: { fontSize: 15, color: AppColors.text, lineHeight: 22 },
  rxCard: {
    backgroundColor: AppColors.surface,
    borderRadius: 10,
    padding: 12,
    marginBottom: 6,
    marginTop: 6,
  },
  rxName: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  rxInfo: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  rxInstructions: {
    fontSize: 12,
    color: AppColors.textLight,
    fontStyle: 'italic',
    marginTop: 4,
  },
  recordDateDetail: {
    fontSize: 12,
    color: AppColors.textLight,
    textAlign: 'center',
    marginTop: 16,
  },
});
