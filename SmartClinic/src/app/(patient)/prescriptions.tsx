import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import * as api from '@/services/api';
import type { Prescription } from '@/types';

export default function PatientPrescriptions() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    if (!user?.patient?.patient_id) return;
    try {
      const data = await api.getPatientPrescriptions(user.patient.patient_id);
      setPrescriptions(data);
    } catch {
      // ignore
    }
  }, [user]);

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

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Prescriptions</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{prescriptions.length}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />}>
        {prescriptions.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="medical-bag" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyTitle}>No Prescriptions Yet</Text>
            <Text style={styles.emptySubtext}>
              Your prescriptions will appear here after consultations.
            </Text>
          </View>
        ) : (
          prescriptions.map((rx) => (
            <View key={rx.prescription_id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.pillIcon}>
                  <MaterialCommunityIcons name="medical-bag" size={20} color={AppColors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.medName}>{rx.medication_name}</Text>
                  <Text style={styles.dateIssued}>Issued: {rx.date_issued}</Text>
                </View>
              </View>

              <View style={styles.detailsGrid}>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Dosage</Text>
                  <Text style={styles.detailValue}>{rx.dosage}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Frequency</Text>
                  <Text style={styles.detailValue}>{rx.frequency}</Text>
                </View>
                {rx.duration && (
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Duration</Text>
                    <Text style={styles.detailValue}>{rx.duration}</Text>
                  </View>
                )}
              </View>

              {rx.instructions && (
                <View style={styles.instructionBox}>
                  <MaterialCommunityIcons name="information-outline" size={16} color={AppColors.primary} />
                  <Text style={styles.instructionText}>{rx.instructions}</Text>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: AppColors.white,
    gap: 10,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text, flex: 1 },
  countBadge: {
    backgroundColor: AppColors.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { color: AppColors.white, fontSize: 13, fontWeight: '700' },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: AppColors.text },
  emptySubtext: { fontSize: 14, color: AppColors.textSecondary, textAlign: 'center' },
  card: {
    backgroundColor: '#F5F3FD',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E4DFF7',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pillIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EAE6F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  medName: { fontSize: 16, fontWeight: '600', color: AppColors.text },
  dateIssued: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 14,
    paddingLeft: 52,
  },
  detailItem: {
    backgroundColor: '#EAE6F9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  detailLabel: { fontSize: 11, color: AppColors.textSecondary, fontWeight: '500' },
  detailValue: { fontSize: 14, fontWeight: '600', color: AppColors.text, marginTop: 2 },
  instructionBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 12,
    paddingLeft: 52,
    backgroundColor: '#EAE6F9',
    padding: 12,
    borderRadius: 10,
  },
  instructionText: { flex: 1, fontSize: 13, color: AppColors.textSecondary, lineHeight: 18 },
});
