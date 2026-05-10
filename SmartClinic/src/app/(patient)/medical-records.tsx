import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import * as api from '@/services/api';
import type { MedicalRecord, Prescription } from '@/types';

export default function PatientMedicalRecords() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const patientId = user?.patient?.patient_id;

  const loadData = useCallback(async () => {
    if (!patientId) return;
    try {
      const data = await api.getPatientMedicalRecords(patientId);
      setRecords(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [patientId]);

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

  const openDetail = (record: MedicalRecord) => {
    setSelectedRecord(record);
    setShowDetail(true);
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-MY', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={AppColors.primary} />
        <Text style={styles.loadingText}>Loading records...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Medical Records</Text>
        <View style={styles.headerBadge}>
          <Text style={styles.headerBadgeText}>{records.length}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={AppColors.primary}
          />
        }>
        {records.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconBg}>
              <MaterialCommunityIcons name="file-document-outline" size={48} color={AppColors.textLight} />
            </View>
            <Text style={styles.emptyTitle}>No Medical Records</Text>
            <Text style={styles.emptySubtext}>
              Your medical records will appear here after your consultations.
            </Text>
          </View>
        ) : (
          records.map((record) => (
            <TouchableOpacity
              key={record.record_id}
              style={styles.card}
              activeOpacity={0.7}
              onPress={() => openDetail(record)}>
              {/* Card Header */}
              <View style={styles.cardHeader}>
                <View style={styles.cardIconBg}>
                  <MaterialCommunityIcons name="file-document" size={20} color={AppColors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardDiagnosis} numberOfLines={1}>
                    {record.diagnosis}
                  </Text>
                  <Text style={styles.cardDate}>{formatDate(record.created_at)}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={20} color={AppColors.textLight} />
              </View>

              {/* Symptoms Preview */}
              {record.symptoms && (
                <View style={styles.previewRow}>
                  <View style={styles.previewTag}>
                    <MaterialCommunityIcons
                      name="dumbbell"
                      size={14}
                      color={AppColors.warning}
                    />
                    <Text style={styles.previewLabel}>Symptoms</Text>
                  </View>
                  <Text style={styles.previewText} numberOfLines={2}>
                    {record.symptoms}
                  </Text>
                </View>
              )}

              {/* Treatment Preview */}
              {record.treatment && (
                <View style={styles.previewRow}>
                  <View style={styles.previewTag}>
                    <MaterialCommunityIcons
                      name="medical-bag"
                      size={14}
                      color={AppColors.success}
                    />
                    <Text style={styles.previewLabel}>Treatment</Text>
                  </View>
                  <Text style={styles.previewText} numberOfLines={2}>
                    {record.treatment}
                  </Text>
                </View>
              )}

              {/* Prescriptions count */}
              {record.prescriptions && record.prescriptions.length > 0 && (
                <View style={styles.prescriptionCountRow}>
                  <MaterialCommunityIcons name="medical-bag" size={14} color={AppColors.primary} />
                  <Text style={styles.prescriptionCountText}>
                    {record.prescriptions.length} medication
                    {record.prescriptions.length > 1 ? 's' : ''} prescribed
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Detail Modal */}
      <Modal visible={showDetail} animationType="slide" presentationStyle="pageSheet">
        <ScrollView
          style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}
          contentContainerStyle={{ paddingBottom: 40 }}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Record Details</Text>
            <TouchableOpacity
              onPress={() => {
                setShowDetail(false);
                setSelectedRecord(null);
              }}>
              <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
            </TouchableOpacity>
          </View>

          {selectedRecord && (
            <>
              {/* Date */}
              <View style={styles.detailDateRow}>
                <MaterialCommunityIcons name="calendar-outline" size={16} color={AppColors.textSecondary} />
                <Text style={styles.detailDateText}>
                  {formatDate(selectedRecord.created_at)}
                </Text>
              </View>

              {/* Diagnosis Section */}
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

              {/* Symptoms Section */}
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

              {/* Treatment Section */}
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

              {/* Prescriptions Section */}
              {selectedRecord.prescriptions && selectedRecord.prescriptions.length > 0 && (
                <View style={styles.detailSection}>
                  <View style={styles.detailSectionHeader}>
                    <View style={[styles.detailIconBg, { backgroundColor: '#ECFEFF' }]}>
                      <MaterialCommunityIcons name="medical-bag" size={18} color={AppColors.primary} />
                    </View>
                    <Text style={styles.detailSectionTitle}>Prescribed Medications</Text>
                  </View>
                  {selectedRecord.prescriptions.map((rx: Prescription) => (
                    <View key={rx.prescription_id} style={styles.rxCard}>
                      <Text style={styles.rxName}>{rx.medication_name}</Text>
                      <View style={styles.rxGrid}>
                        <View style={styles.rxGridItem}>
                          <Text style={styles.rxGridLabel}>Dosage</Text>
                          <Text style={styles.rxGridValue}>{rx.dosage}</Text>
                        </View>
                        <View style={styles.rxGridItem}>
                          <Text style={styles.rxGridLabel}>Frequency</Text>
                          <Text style={styles.rxGridValue}>{rx.frequency}</Text>
                        </View>
                        {rx.duration && (
                          <View style={styles.rxGridItem}>
                            <Text style={styles.rxGridLabel}>Duration</Text>
                            <Text style={styles.rxGridValue}>{rx.duration}</Text>
                          </View>
                        )}
                      </View>
                      {rx.instructions && (
                        <View style={styles.rxInstructions}>
                          <MaterialCommunityIcons
                            name="information-outline"
                            size={14}
                            color={AppColors.primary}
                          />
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
  centered: { alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontSize: 14, color: AppColors.textSecondary, marginTop: 12 },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: AppColors.white,
    gap: 10,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  headerBadge: {
    backgroundColor: AppColors.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  headerBadgeText: { fontSize: 13, fontWeight: '700', color: AppColors.primary },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 12,
  },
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
  emptySubtext: {
    fontSize: 14,
    color: AppColors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 20,
  },

  // Cards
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
  cardDiagnosis: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  cardDate: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  previewRow: {
    marginTop: 12,
    paddingLeft: 52,
  },
  previewTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  previewLabel: { fontSize: 12, fontWeight: '600', color: AppColors.textSecondary },
  previewText: { fontSize: 13, color: AppColors.textSecondary, lineHeight: 18 },
  prescriptionCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingLeft: 52,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  prescriptionCountText: { fontSize: 13, fontWeight: '600', color: AppColors.primary },

  // Modal
  modalContainer: { flex: 1, backgroundColor: AppColors.white, paddingHorizontal: 20 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  detailDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 20,
  },
  detailDateText: { fontSize: 14, color: AppColors.textSecondary },

  // Detail sections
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

  // Prescription cards in detail
  rxCard: {
    backgroundColor: AppColors.background,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    marginLeft: 44,
  },
  rxName: { fontSize: 15, fontWeight: '600', color: AppColors.text, marginBottom: 8 },
  rxGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rxGridItem: {
    backgroundColor: AppColors.white,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 80,
  },
  rxGridLabel: { fontSize: 11, color: AppColors.textLight, marginBottom: 2 },
  rxGridValue: { fontSize: 13, fontWeight: '600', color: AppColors.text },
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
