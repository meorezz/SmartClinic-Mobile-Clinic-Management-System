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
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { StatusBadge } from '@/components/StatusBadge';
import * as api from '@/services/api';
import type { Appointment } from '@/types';

const formatDisplayDate = (dateStr: string) => {
  try {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-MY', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

export default function StaffAppointments() {
  const insets = useSafeAreaInsets();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [actionLoading, setActionLoading] = useState<number | null>(null);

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

  const filters = ['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'] as const;

  const statusCounts = {
    All: appointments.length,
    Pending: appointments.filter((a) => a.status === 'Pending').length,
    Confirmed: appointments.filter((a) => a.status === 'Confirmed').length,
    Completed: appointments.filter((a) => a.status === 'Completed').length,
    Cancelled: appointments.filter((a) => a.status === 'Cancelled').length,
  };

  const filtered = appointments.filter((a) => {
    const matchesFilter = filter === 'All' || a.status === filter;
    if (!matchesFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const patientName = (a.patient?.full_name || a.patient_name || '').toLowerCase();
    const doctorName = (a.doctor?.full_name || a.doctor_name || '').toLowerCase();
    return patientName.includes(q) || doctorName.includes(q);
  });

  const handleUpdateStatus = async (apt: Appointment, newStatus: string) => {
    const actionLabel =
      newStatus === 'Confirmed' ? 'confirm' : newStatus === 'Completed' ? 'complete' : 'cancel';

    Alert.alert(
      'Update Status',
      `Are you sure you want to ${actionLabel} this appointment?`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          onPress: async () => {
            setActionLoading(apt.appointment_id);
            try {
              await api.updateAppointment(apt.appointment_id, { status: newStatus } as any);
              await loadData();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to update appointment.');
            } finally {
              setActionLoading(null);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Appointments</Text>
        <Text style={styles.headerCount}>{appointments.length} total</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={18} color={AppColors.textLight} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search patient or doctor..."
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

      {/* Filter Chips with Counts */}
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
            <View style={[styles.filterCount, filter === f && styles.filterCountActive]}>
              <Text style={[styles.filterCountText, filter === f && styles.filterCountTextActive]}>
                {statusCounts[f]}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Appointment List */}
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={AppColors.primary}
          />
        }>
        {filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="calendar-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyText}>
              {search
                ? 'No appointments match your search'
                : `No ${filter !== 'All' ? filter.toLowerCase() : ''} appointments`}
            </Text>
          </View>
        ) : (
          filtered.map((apt) => {
            const isLoading = actionLoading === apt.appointment_id;

            return (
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
                    <MaterialCommunityIcons name="calendar-outline" size={14} color={AppColors.textSecondary} />
                    <Text style={styles.detailText}>{formatDisplayDate(apt.appointment_date)}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <MaterialCommunityIcons name="clock-outline" size={14} color={AppColors.textSecondary} />
                    <Text style={styles.detailText}>{apt.appointment_time}</Text>
                  </View>
                </View>

                {apt.reason && (
                  <Text style={styles.cardReason} numberOfLines={2}>
                    Reason: {apt.reason}
                  </Text>
                )}

                {/* Actions for Pending */}
                {apt.status === 'Pending' && (
                  <View style={styles.actionsRow}>
                    {isLoading ? (
                      <View style={styles.loadingRow}>
                        <ActivityIndicator size="small" color={AppColors.primary} />
                      </View>
                    ) : (
                      <>
                        <TouchableOpacity
                          style={[styles.actionBtn, { backgroundColor: '#D1FAE5' }]}
                          onPress={() => handleUpdateStatus(apt, 'Confirmed')}>
                          <MaterialCommunityIcons name="check" size={16} color={AppColors.success} />
                          <Text style={[styles.actionBtnText, { color: AppColors.success }]}>
                            Confirm
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionBtn, { backgroundColor: '#FEE2E2' }]}
                          onPress={() => handleUpdateStatus(apt, 'Cancelled')}>
                          <MaterialCommunityIcons name="close" size={16} color={AppColors.error} />
                          <Text style={[styles.actionBtnText, { color: AppColors.error }]}>
                            Cancel
                          </Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                )}

                {/* Actions for Confirmed */}
                {apt.status === 'Confirmed' && (
                  <View style={styles.actionsRow}>
                    {isLoading ? (
                      <View style={styles.loadingRow}>
                        <ActivityIndicator size="small" color={AppColors.primary} />
                      </View>
                    ) : (
                      <>
                        <TouchableOpacity
                          style={[styles.actionBtn, { backgroundColor: '#E0F2FE' }]}
                          onPress={() => handleUpdateStatus(apt, 'Completed')}>
                          <MaterialCommunityIcons name="check-all" size={16} color={AppColors.primary} />
                          <Text style={[styles.actionBtnText, { color: AppColors.primary }]}>
                            Complete
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionBtn, { backgroundColor: '#FEE2E2' }]}
                          onPress={() => handleUpdateStatus(apt, 'Cancelled')}>
                          <MaterialCommunityIcons name="close" size={16} color={AppColors.error} />
                          <Text style={[styles.actionBtnText, { color: AppColors.error }]}>
                            Cancel
                          </Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                )}
              </View>
            );
          })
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
    paddingVertical: 14,
    backgroundColor: AppColors.background,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: AppColors.text, letterSpacing: -0.3 },
  headerCount: { fontSize: 13, color: AppColors.textSecondary, fontWeight: '600' },
  searchContainer: {
    backgroundColor: AppColors.background,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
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
  filterScroll: { backgroundColor: AppColors.background, flexGrow: 0 },
  filterContent: { paddingHorizontal: 20, paddingBottom: 14, gap: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: AppColors.white,
    borderWidth: 1,
    borderColor: AppColors.border,
    gap: 6,
  },
  filterChipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  filterText: { fontSize: 13, fontWeight: '600', color: AppColors.textSecondary },
  filterTextActive: { color: AppColors.white },
  filterCount: {
    backgroundColor: AppColors.border,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  filterCountActive: { backgroundColor: 'rgba(255,255,255,0.25)' },
  filterCountText: { fontSize: 11, fontWeight: '700', color: AppColors.textSecondary },
  filterCountTextActive: { color: AppColors.white },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: AppColors.textSecondary, textAlign: 'center' },
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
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
    borderRadius: 999,
  },
  actionBtnText: { fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  loadingRow: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 10,
  },
});
