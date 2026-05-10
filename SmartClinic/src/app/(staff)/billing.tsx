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
import { StatusBadge } from '@/components/StatusBadge';
import * as api from '@/services/api';
import type { Billing, Appointment } from '@/types';

const PAYMENT_METHODS = ['Cash', 'Card', 'DuitNow QR', 'Touch N Go'];

function parseBillDescription(description: string) {
  const diagMatch = description.match(/Diagnosis:\s*(.+)/);
  const diagnosis = diagMatch ? diagMatch[1].trim() : null;

  const prescBlock = description.match(/Prescriptions\s*[-—]+\n?([\s\S]*?)(?=[-—]+\s*Fee Breakdown|$)/i);
  const prescriptions = prescBlock
    ? prescBlock[1]
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.toLowerCase().startsWith('medicine total'))
    : [];

  const feeBlock = description.split(/[-—]+\s*Fee Breakdown\s*[-—]+/i)[1] ?? '';
  const get = (label: string) => {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = feeBlock.match(new RegExp(`^\\s*${escaped}\\s*:\\s*(RM [\\d.]+)`, 'm'));
    return m ? m[1] : null;
  };
  const breakdown = feeBlock
    ? {
        consultationFee: get('Consultation Fee'),
        medicineTotal: get('Medicine Total'),
        sst: get('SST (6%)'),
        total: get('Total'),
      }
    : null;

  return { diagnosis, prescriptions, breakdown };
}

function BillDetails({ description }: { description: string }) {
  const { diagnosis, prescriptions, breakdown } = parseBillDescription(description);
  const hasContent = diagnosis || prescriptions.length > 0 || breakdown?.total;
  if (!hasContent) return <Text style={styles.cardDesc}>{description}</Text>;

  return (
    <View style={styles.billDetails}>
      {diagnosis && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionLabel}>Diagnosis</Text>
          <Text style={styles.detailText}>{diagnosis}</Text>
        </View>
      )}
      {prescriptions.length > 0 && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionLabel}>Prescriptions</Text>
          {prescriptions.map((p, i) => (
            <View key={i} style={styles.prescriptionRow}>
              <View style={styles.prescriptionDot} />
              <Text style={styles.detailText}>{p}</Text>
            </View>
          ))}
        </View>
      )}
      {breakdown?.total && (
        <View style={styles.detailBreakdown}>
          <Text style={styles.detailSectionLabel}>Fee Breakdown</Text>
          <View style={styles.breakdownInner}>
            {breakdown.consultationFee && (
              <View style={styles.feeRow}>
                <Text style={styles.feeLabel}>Consultation Fee</Text>
                <Text style={styles.feeValue}>{breakdown.consultationFee}</Text>
              </View>
            )}
            {breakdown.medicineTotal && (
              <View style={styles.feeRow}>
                <Text style={styles.feeLabel}>Medicine</Text>
                <Text style={styles.feeValue}>{breakdown.medicineTotal}</Text>
              </View>
            )}
            {breakdown.sst && (
              <View style={[styles.feeRow, styles.feeRowDivider]}>
                <Text style={styles.feeLabel}>SST (6%)</Text>
                <Text style={styles.feeValue}>{breakdown.sst}</Text>
              </View>
            )}
            {breakdown.total && (
              <View style={[styles.feeRow, styles.feeRowTotal]}>
                <Text style={styles.feeTotalLabel}>Total</Text>
                <Text style={styles.feeTotalValue}>{breakdown.total}</Text>
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

export default function StaffBilling() {
  const insets = useSafeAreaInsets();
  const [billings, setBillings] = useState<Billing[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string>('All');
  const [showCreate, setShowCreate] = useState(false);
  const [showPay, setShowPay] = useState(false);
  const [showSetAmount, setShowSetAmount] = useState(false);
  const [loading, setLoading] = useState(false);
  const [payLoading, setPayLoading] = useState(false);
  const [setAmountLoading, setSetAmountLoading] = useState(false);
  const [consultationFee, setConsultationFee] = useState('');

  // Create form
  const [selectedApptId, setSelectedApptId] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');

  // Pay form
  const [selectedBill, setSelectedBill] = useState<Billing | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('');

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
      resetCreateForm();
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePay = async () => {
    if (!selectedBill || !paymentMethod) {
      Alert.alert('Error', 'Please select a payment method.');
      return;
    }
    setPayLoading(true);
    try {
      await api.payBilling(selectedBill.billing_id, paymentMethod);
      Alert.alert('Success', 'Payment recorded successfully.');
      setShowPay(false);
      setSelectedBill(null);
      setPaymentMethod('');
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setPayLoading(false);
    }
  };

  const openPayModal = (bill: Billing) => {
    setSelectedBill(bill);
    setPaymentMethod('');
    setShowPay(true);
  };

  const openSetAmountModal = (bill: Billing) => {
    setSelectedBill(bill);
    setConsultationFee('');
    setShowSetAmount(true);
  };

  const handleSetAmount = async () => {
    if (!selectedBill) return;
    const fee = parseFloat(consultationFee);
    if (isNaN(fee) || fee < 0) {
      Alert.alert('Error', 'Please enter a valid consultation fee.');
      return;
    }
    const medTotal = Number(selectedBill.total_amount);
    setSetAmountLoading(true);
    try {
      await api.updateBillingAmount(
        selectedBill.billing_id,
        fee,
        medTotal,
        selectedBill.description ?? undefined
      );
      Alert.alert('Success', 'Bill finalised and patient has been notified.');
      setShowSetAmount(false);
      setSelectedBill(null);
      setConsultationFee('');
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setSetAmountLoading(false);
    }
  };

  const resetCreateForm = () => {
    setSelectedApptId(null);
    setAmount('');
    setDescription('');
  };

  const filters = ['All', 'Unpaid', 'Paid'] as const;
  const unpaid = billings.filter((b) => b.payment_status === 'Unpaid');
  const paid = billings.filter((b) => b.payment_status === 'Paid');

  const filteredBillings = billings.filter((b) => {
    if (filter === 'All') return true;
    return b.payment_status === filter;
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Billing</Text>
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => setShowCreate(true)}>
          <MaterialCommunityIcons name="plus" size={20} color={AppColors.white} />
          <Text style={styles.createBtnText}>Generate</Text>
        </TouchableOpacity>
      </View>

      {/* Summary Cards */}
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

      {/* Filter Tabs */}
      <View style={styles.filterRow}>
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
      </View>

      {/* Billing List */}
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />
        }>
        {filteredBillings.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="receipt-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyText}>
              No {filter !== 'All' ? filter.toLowerCase() : ''} bills
            </Text>
          </View>
        ) : (
          filteredBillings.map((bill) => (
            <View key={bill.billing_id} style={styles.card}>
              <View style={styles.cardRow}>
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons
                    name={bill.payment_status === 'Paid' ? 'check-circle' : 'receipt-outline'}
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
                </View>
                <StatusBadge status={bill.payment_status} />
              </View>
              {bill.description && <BillDetails description={bill.description} />}

              <View style={styles.cardFooter}>
                <Text style={styles.cardDate}>Bill #{bill.billing_id}</Text>
                {bill.payment_method && (
                  <Text style={styles.cardDate}>via {bill.payment_method}</Text>
                )}
              </View>

              {/* Action buttons for unpaid bills */}
              {bill.payment_status === 'Unpaid' && (
                <View style={styles.cardActions}>
                  {bill.description?.includes('--- Fee Breakdown ---') ? (
                    // Consultation fee already set — ready for payment
                    <TouchableOpacity
                      style={styles.payBtn}
                      onPress={() => openPayModal(bill)}
                      activeOpacity={0.7}>
                      <MaterialCommunityIcons name="cash" size={16} color={AppColors.success} />
                      <Text style={styles.payBtnText}>Mark as Paid</Text>
                    </TouchableOpacity>
                  ) : (
                    // Need to add consultation fee before collecting payment
                    <TouchableOpacity
                      style={styles.setAmountBtn}
                      onPress={() => openSetAmountModal(bill)}
                      activeOpacity={0.7}>
                      <MaterialCommunityIcons name="pencil-outline" size={16} color={AppColors.primary} />
                      <Text style={styles.setAmountBtnText}>Set Consult Fee</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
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
            <TouchableOpacity onPress={() => { setShowCreate(false); resetCreateForm(); }}>
              <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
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

      {/* Set Consultation Fee Modal */}
      <Modal visible={showSetAmount} animationType="slide" transparent>
        <View style={styles.payModalOverlay}>
          <View style={[styles.payModalContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Set Consultation Fee</Text>
              <TouchableOpacity onPress={() => { setShowSetAmount(false); setSelectedBill(null); }}>
                <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
              </TouchableOpacity>
            </View>

            {selectedBill && (() => {
              const medTotal = Number(selectedBill.total_amount);
              const fee = parseFloat(consultationFee) || 0;
              const subtotal = fee + medTotal;
              const sst = subtotal * 0.06;
              const total = subtotal + sst;
              return (
                <>
                  <View style={styles.payBillInfo}>
                    <Text style={styles.payBillPatient}>
                      {selectedBill.patient?.full_name || selectedBill.patient_name || 'Patient'}
                    </Text>
                  </View>

                  <Text style={styles.fieldLabel}>Consultation Fee (RM)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., 30.00"
                    placeholderTextColor={AppColors.textLight}
                    value={consultationFee}
                    onChangeText={setConsultationFee}
                    keyboardType="decimal-pad"
                    autoFocus
                  />

                  {/* Fee Breakdown */}
                  <View style={styles.breakdownCard}>
                    <Text style={styles.breakdownTitle}>Bill Breakdown</Text>
                    <View style={styles.breakdownRow}>
                      <Text style={styles.breakdownLabel}>Consultation Fee</Text>
                      <Text style={styles.breakdownValue}>RM {fee.toFixed(2)}</Text>
                    </View>
                    <View style={styles.breakdownRow}>
                      <Text style={styles.breakdownLabel}>Medicine Total</Text>
                      <Text style={styles.breakdownValue}>RM {medTotal.toFixed(2)}</Text>
                    </View>
                    <View style={[styles.breakdownRow, styles.breakdownSST]}>
                      <Text style={styles.breakdownLabel}>SST (6%)</Text>
                      <Text style={styles.breakdownValue}>RM {sst.toFixed(2)}</Text>
                    </View>
                    <View style={[styles.breakdownRow, styles.breakdownTotal]}>
                      <Text style={styles.breakdownTotalLabel}>Total</Text>
                      <Text style={styles.breakdownTotalValue}>RM {total.toFixed(2)}</Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.submitBtn, setAmountLoading && { opacity: 0.7 }]}
                    onPress={handleSetAmount}
                    disabled={setAmountLoading}>
                    {setAmountLoading ? (
                      <ActivityIndicator color={AppColors.white} />
                    ) : (
                      <Text style={styles.submitBtnText}>Confirm & Notify Patient</Text>
                    )}
                  </TouchableOpacity>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Pay Bill Modal */}
      <Modal visible={showPay} animationType="slide" transparent>
        <View style={styles.payModalOverlay}>
          <View style={[styles.payModalContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Record Payment</Text>
              <TouchableOpacity onPress={() => { setShowPay(false); setSelectedBill(null); }}>
                <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
              </TouchableOpacity>
            </View>

            {selectedBill && (
              <View style={styles.payBillInfo}>
                <Text style={styles.payBillPatient}>
                  {selectedBill.patient?.full_name || selectedBill.patient_name || 'Patient'}
                </Text>
                <Text style={styles.payBillAmount}>
                  RM {Number(selectedBill.total_amount).toFixed(2)}
                </Text>
                {selectedBill.description && (
                  <Text style={styles.payBillDesc}>{selectedBill.description}</Text>
                )}
              </View>
            )}

            <Text style={styles.fieldLabel}>Payment Method</Text>
            <View style={styles.payMethodGrid}>
              {PAYMENT_METHODS.map((method) => (
                <TouchableOpacity
                  key={method}
                  style={[
                    styles.payMethodChip,
                    paymentMethod === method && styles.payMethodChipActive,
                  ]}
                  onPress={() => setPaymentMethod(method)}>
                  <MaterialCommunityIcons
                    name={
                      method === 'Cash' ? 'cash' :
                      method === 'Card' ? 'credit-card-outline' :
                      method === 'DuitNow QR' ? 'qrcode' :
                      'cellphone'
                    }
                    size={18}
                    color={paymentMethod === method ? AppColors.white : AppColors.primary}
                  />
                  <Text style={[
                    styles.payMethodText,
                    paymentMethod === method && styles.payMethodTextActive,
                  ]}>
                    {method}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, (!paymentMethod || payLoading) && { opacity: 0.7 }]}
              onPress={handlePay}
              disabled={!paymentMethod || payLoading}>
              {payLoading ? (
                <ActivityIndicator color={AppColors.white} />
              ) : (
                <Text style={styles.submitBtnText}>Confirm Payment</Text>
              )}
            </TouchableOpacity>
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
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
    marginTop: 14,
    marginBottom: 4,
  },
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
  billDetails: { marginTop: 12, gap: 10 },
  detailSection: { gap: 4 },
  detailSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: AppColors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  detailText: { fontSize: 13, color: AppColors.text, lineHeight: 18 },
  prescriptionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 4 },
  prescriptionDot: {
    width: 5, height: 5, borderRadius: 3,
    backgroundColor: AppColors.primary, marginTop: 7,
  },
  detailBreakdown: { gap: 6 },
  breakdownInner: {
    backgroundColor: AppColors.surface,
    borderRadius: 10,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  feeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feeRowDivider: {
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
    paddingTop: 6,
    marginTop: 2,
  },
  feeRowTotal: {
    borderTopWidth: 1.5,
    borderTopColor: AppColors.primary,
    paddingTop: 8,
    marginTop: 2,
  },
  feeLabel: { fontSize: 13, color: AppColors.textSecondary },
  feeValue: { fontSize: 13, fontWeight: '600', color: AppColors.text },
  feeTotalLabel: { fontSize: 14, fontWeight: '700', color: AppColors.text },
  feeTotalValue: { fontSize: 15, fontWeight: '800', color: AppColors.primary },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  cardDate: { fontSize: 12, color: AppColors.textLight },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  payBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: '#D1FAE5',
  },
  payBtnText: { fontSize: 14, fontWeight: '600', color: AppColors.success },
  setAmountBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: 10,
    backgroundColor: AppColors.surface, borderWidth: 1.5, borderColor: AppColors.primary,
  },
  setAmountBtnText: { fontSize: 14, fontWeight: '600', color: AppColors.primary },

  // Modals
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

  // Pay Modal
  payModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  payModalContent: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  payBillInfo: {
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    padding: 16,
    gap: 4,
  },
  payBillPatient: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  payBillAmount: { fontSize: 20, fontWeight: '700', color: AppColors.primary },
  payBillDesc: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  payMethodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  payMethodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: AppColors.surface,
    borderWidth: 1.5,
    borderColor: AppColors.border,
  },
  payMethodChipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  payMethodText: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  payMethodTextActive: { color: AppColors.white },

  // Fee Breakdown
  breakdownCard: {
    marginTop: 16,
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: AppColors.border,
    gap: 10,
  },
  breakdownTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: AppColors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownSST: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  breakdownLabel: { fontSize: 14, color: AppColors.textSecondary },
  breakdownValue: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  breakdownTotal: {
    paddingTop: 10,
    borderTopWidth: 1.5,
    borderTopColor: AppColors.primary,
    marginTop: 2,
  },
  breakdownTotalLabel: { fontSize: 16, fontWeight: '700', color: AppColors.text },
  breakdownTotalValue: { fontSize: 18, fontWeight: '800', color: AppColors.primary },
});
