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
import type { Billing, Appointment } from '@/types';

export default function StaffBilling() {
  const insets = useSafeAreaInsets();
  const [billings, setBillings] = useState<Billing[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(false);

  // Create form
  const [selectedApptId, setSelectedApptId] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [bills, appts] = await Promise.all([
        api.getAllBillings(),
        api.getAppointments(),
      ]);
      setBillings(bills);
      setAppointments(appts.filter((a) => a.status === 'Completed'));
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

  const handleCreate = async () => {
    if (!selectedApptId || !amount) {
      Alert.alert('Error', 'Please select an appointment and enter an amount.');
      return;
    }
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount.');
      return;
    }
    setLoading(true);
    try {
      await api.createBilling({
        appointment_id: selectedApptId,
        total_amount: numAmount,
        description: description || undefined,
      });
      Alert.alert('Success', 'Bill generated successfully.');
      setShowCreate(false);
      resetForm();
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedApptId(null);
    setAmount('');
    setDescription('');
  };

  const unpaid = billings.filter((b) => b.payment_status === 'Unpaid');
  const paid = billings.filter((b) => b.payment_status === 'Paid');

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Billing Management</Text>
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => setShowCreate(true)}>
          <Ionicons name="add" size={20} color={AppColors.white} />
          <Text style={styles.createBtnText}>Generate</Text>
        </TouchableOpacity>
      </View>

      {/* Summary cards */}
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { borderLeftColor: AppColors.error }]}>
          <Text style={styles.summaryAmount}>
            RM {unpaid.reduce((s, b) => s + Number(b.total_amount), 0).toFixed(2)}
          </Text>
          <Text style={styles.summaryLabel}>Unpaid ({unpaid.length})</Text>
        </View>
        <View style={[styles.summaryCard, { borderLeftColor: AppColors.success }]}>
          <Text style={styles.summaryAmount}>
            RM {paid.reduce((s, b) => s + Number(b.total_amount), 0).toFixed(2)}
          </Text>
          <Text style={styles.summaryLabel}>Collected ({paid.length})</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />}>
        {billings.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyText}>No bills generated yet</Text>
          </View>
        ) : (
          billings.map((bill) => (
            <View key={bill.billing_id} style={styles.card}>
              <View style={styles.cardRow}>
                <View style={styles.cardIcon}>
                  <Ionicons
                    name={bill.payment_status === 'Paid' ? 'checkmark-circle' : 'receipt-outline'}
                    size={20}
                    color={bill.payment_status === 'Paid' ? AppColors.success : AppColors.error}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardPatient}>
                    {bill.patient?.full_name || bill.patient_name || 'Patient'}
                  </Text>
                  <Text style={styles.cardAmount}>
                    RM {Number(bill.total_amount).toFixed(2)}
                  </Text>
                  {bill.description && (
                    <Text style={styles.cardDesc}>{bill.description}</Text>
                  )}
                </View>
                <StatusBadge status={bill.payment_status} />
              </View>
              <View style={styles.cardFooter}>
                <Text style={styles.cardDate}>Bill #{bill.billing_id}</Text>
                {bill.payment_method && (
                  <Text style={styles.cardDate}>via {bill.payment_method}</Text>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Create Bill Modal */}
      <Modal visible={showCreate} animationType="slide" presentationStyle="pageSheet">
        <ScrollView
          style={[styles.modalContainer, { paddingTop: insets.top + 10 }]}
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled">
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Generate Bill</Text>
            <TouchableOpacity onPress={() => { setShowCreate(false); resetForm(); }}>
              <Ionicons name="close" size={24} color={AppColors.text} />
            </TouchableOpacity>
          </View>

          <Text style={styles.fieldLabel}>Select Completed Appointment</Text>
          {appointments.length === 0 ? (
            <Text style={styles.noAppts}>No completed appointments available.</Text>
          ) : (
            <ScrollView style={{ maxHeight: 200 }}>
              {appointments.map((apt) => (
                <TouchableOpacity
                  key={apt.appointment_id}
                  style={[
                    styles.apptOption,
                    selectedApptId === apt.appointment_id && styles.apptOptionActive,
                  ]}
                  onPress={() => setSelectedApptId(apt.appointment_id)}>
                  <Text style={[
                    styles.apptOptionText,
                    selectedApptId === apt.appointment_id && styles.apptOptionTextActive,
                  ]}>
                    {apt.patient?.full_name || apt.patient_name || 'Patient'} - {apt.appointment_date}
                  </Text>
                  <Text style={[
                    styles.apptOptionSub,
                    selectedApptId === apt.appointment_id && styles.apptOptionSubActive,
                  ]}>
                    Dr. {apt.doctor?.full_name || apt.doctor_name || 'Doctor'}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          <Text style={styles.fieldLabel}>Amount (RM)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., 50.00"
            placeholderTextColor={AppColors.textLight}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />

          <Text style={styles.fieldLabel}>Description (Optional)</Text>
          <TextInput
            style={[styles.input, { minHeight: 80 }]}
            placeholder="e.g., Consultation fee + medication"
            placeholderTextColor={AppColors.textLight}
            value={description}
            onChangeText={setDescription}
            multiline
          />

          <TouchableOpacity
            style={[styles.submitBtn, loading && { opacity: 0.7 }]}
            onPress={handleCreate}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color={AppColors.white} />
            ) : (
              <Text style={styles.submitBtnText}>Generate Bill</Text>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: AppColors.white,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  createBtnText: { color: AppColors.white, fontSize: 14, fontWeight: '600' },
  summaryRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
    marginTop: 12,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: AppColors.white,
    borderRadius: 12,
    padding: 14,
    borderLeftWidth: 3,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  summaryAmount: { fontSize: 18, fontWeight: '700', color: AppColors.text },
  summaryLabel: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: AppColors.textSecondary },
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardPatient: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  cardAmount: { fontSize: 16, fontWeight: '700', color: AppColors.primary, marginTop: 2 },
  cardDesc: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  cardDate: { fontSize: 12, color: AppColors.textLight },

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
  noAppts: { fontSize: 14, color: AppColors.textSecondary, fontStyle: 'italic' },
  apptOption: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: AppColors.border,
  },
  apptOptionActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  apptOptionText: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  apptOptionTextActive: { color: AppColors.white },
  apptOptionSub: { fontSize: 12, color: AppColors.textSecondary, marginTop: 2 },
  apptOptionSubActive: { color: AppColors.primaryLight },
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
  submitBtn: {
    backgroundColor: AppColors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  submitBtnText: { color: AppColors.white, fontSize: 17, fontWeight: '700' },
});
