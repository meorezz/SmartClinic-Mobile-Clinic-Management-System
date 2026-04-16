import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { StatusBadge } from '@/components/StatusBadge';
import * as api from '@/services/api';
import type { Appointment } from '@/types';

export default function StaffAppointments() {
  const insets = useSafeAreaInsets();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string>('All');

  const loadData = useCallback(async () => {
    try {
      const data = await api.getAppointments();
      setAppointments(data);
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

  const filters = ['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'];
  const filtered =
    filter === 'All'
      ? appointments
      : appointments.filter((a) => a.status === filter);

  const handleUpdateStatus = (apt: Appointment, newStatus: string) => {
    Alert.alert(
      'Update Status',
      `Change status to "${newStatus}"?`,
      [
        { text: 'Cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            try {
              await api.updateAppointment(apt.appointment_id, { status: newStatus } as any);
              loadData();
            } catch (err: any) {
              Alert.alert('Error', err.message);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Appointment List</Text>
        <Text style={styles.headerCount}>{appointments.length} total</Text>
      </View>

      {/* Filter tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterContent}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterChip, filter === f && styles.filterChipActive]}
            onPress={() => setFilter(f)}>
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />}>
        {filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyText}>No {filter !== 'All' ? filter.toLowerCase() : ''} appointments</Text>
          </View>
        ) : (
          filtered.map((apt) => (
            <View key={apt.appointment_id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardPatient}>
                    {apt.patient?.full_name || apt.patient_name || 'Patient'}
                  </Text>
                  <Text style={styles.cardDoctor}>
                    Dr. {apt.doctor?.full_name || apt.doctor_name || 'Doctor'}
                  </Text>
                </View>
                <StatusBadge status={apt.status} />
              </View>

              <View style={styles.cardDetails}>
                <View style={styles.detailItem}>
                  <Ionicons name="calendar-outline" size={14} color={AppColors.textSecondary} />
                  <Text style={styles.detailText}>{apt.appointment_date}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Ionicons name="time-outline" size={14} color={AppColors.textSecondary} />
                  <Text style={styles.detailText}>{apt.appointment_time}</Text>
                </View>
              </View>

              {apt.reason && (
                <Text style={styles.cardReason}>Reason: {apt.reason}</Text>
              )}

              {/* Status update actions */}
              {apt.status === 'Pending' && (
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#D1FAE5' }]}
                    onPress={() => handleUpdateStatus(apt, 'Confirmed')}>
                    <Ionicons name="checkmark" size={16} color={AppColors.success} />
                    <Text style={[styles.actionBtnText, { color: AppColors.success }]}>
                      Confirm
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#FEE2E2' }]}
                    onPress={() => handleUpdateStatus(apt, 'Cancelled')}>
                    <Ionicons name="close" size={16} color={AppColors.error} />
                    <Text style={[styles.actionBtnText, { color: AppColors.error }]}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: AppColors.white,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  headerCount: { fontSize: 14, color: AppColors.textSecondary },
  filterScroll: { backgroundColor: AppColors.white, flexGrow: 0 },
  filterContent: { paddingHorizontal: 20, paddingBottom: 12, gap: 8 },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  filterChipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  filterText: { fontSize: 13, fontWeight: '600', color: AppColors.textSecondary },
  filterTextActive: { color: AppColors.white },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: AppColors.textSecondary },
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardPatient: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  cardDoctor: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  cardDetails: { flexDirection: 'row', gap: 16, marginTop: 10 },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  detailText: { fontSize: 13, color: AppColors.textSecondary },
  cardReason: {
    fontSize: 12,
    color: AppColors.textLight,
    marginTop: 8,
    fontStyle: 'italic',
  },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionBtnText: { fontSize: 14, fontWeight: '600' },
});
