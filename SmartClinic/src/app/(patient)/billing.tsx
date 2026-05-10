import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import * as api from '@/services/api';
import type { Billing } from '@/types';

const paymentMethods = [
  { id: 'DuitNow QR', label: 'DuitNow QR', icon: 'qrcode' as const },
  { id: 'Touch N Go', label: 'Touch N Go', icon: 'cellphone' as const },
  { id: 'Card', label: 'Card', icon: 'credit-card-outline' as const },
  { id: 'Cash', label: 'Cash', icon: 'cash' as const },
];

/** Extract lines from the --- Fee Breakdown --- block in the description */
function parseFeeBreakdown(description: string | undefined): {
  consultationFee: string | null;
  medicineTotal: string | null;
  sst: string | null;
  total: string | null;
} | null {
  if (!description?.includes('--- Fee Breakdown ---')) return null;
  const block = description.split('--- Fee Breakdown ---')[1] ?? '';
  // Use ^ with multiline flag so each label is matched at line start,
  // preventing "Total" from matching inside "Medicine Total".
  const get = (label: string) => {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = block.match(new RegExp(`^\\s*${escaped}\\s*:\\s*(RM [\\d.]+)`, 'm'));
    return match ? match[1] : null;
  };
  return {
    consultationFee: get('Consultation Fee'),
    medicineTotal: get('Medicine Total'),
    sst: get('SST (6%)'),
    total: get('Total'),
  };
}

export default function PatientBilling() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [billings, setBillings] = useState<Billing[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [payModal, setPayModal] = useState<Billing | null>(null);
  const [selectedMethod, setSelectedMethod] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [receipt, setReceipt] = useState<Billing | null>(null);

  const loadData = useCallback(async () => {
    try {
      // patient_id comes from user.patient (always present after login fix)
      // Fall back to fetching profile if somehow missing
      let patientId = user?.patient?.patient_id;
      if (!patientId) {
        const profile = await api.getProfile();
        patientId = profile.patient?.patient_id;
      }
      if (!patientId) return;
      const data = await api.getPatientBillings(patientId);
      setBillings(data);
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

  const openPayModal = (bill: Billing) => {
    setPayModal(bill);
    setSelectedMethod('');
  };

  const handlePay = async () => {
    if (!payModal || !selectedMethod) return;
    setPayLoading(true);
    try {
      const updated = await api.payBilling(payModal.billing_id, selectedMethod);
      setPayModal(null);
      setSelectedMethod('');
      setReceipt(updated);
      loadData();
    } catch (err: any) {
      Alert.alert('Payment Failed', err.message);
    } finally {
      setPayLoading(false);
    }
  };

  const unpaid = billings.filter((b) => b.payment_status === 'Unpaid');
  const paid = billings.filter((b) => b.payment_status === 'Paid');

  // Bills that have been finalised by staff (fee breakdown present)
  const readyToPay = unpaid.filter((b) => b.description?.includes('--- Fee Breakdown ---'));
  // Bills pending staff finalisation
  const pendingStaff = unpaid.filter((b) => !b.description?.includes('--- Fee Breakdown ---'));

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Billing & Payments</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={AppColors.primary} />}>

        {billings.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="receipt-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyText}>No bills yet</Text>
          </View>
        ) : (
          <>
            {/* Bills ready to pay */}
            {readyToPay.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>Ready to Pay</Text>
                {readyToPay.map((bill) => {
                  const breakdown = parseFeeBreakdown(bill.description);
                  return (
                    <View key={bill.billing_id} style={[styles.card, styles.cardReady]}>
                      <View style={styles.cardRow}>
                        <View style={[styles.cardIcon, { backgroundColor: '#FEF3C7' }]}>
                          <MaterialCommunityIcons name="receipt-outline" size={20} color="#D97706" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardAmount}>
                            RM {Number(bill.total_amount).toFixed(2)}
                          </Text>
                          <Text style={styles.cardDate}>Bill #{bill.billing_id}</Text>
                        </View>
                        <StatusBadge status={bill.payment_status} />
                      </View>

                      {/* Fee Breakdown */}
                      {breakdown && (
                        <View style={styles.breakdownBlock}>
                          <BreakdownRow label="Consultation Fee" value={breakdown.consultationFee} />
                          <BreakdownRow label="Medicine" value={breakdown.medicineTotal} />
                          <BreakdownRow label="SST (6%)" value={breakdown.sst} divider />
                          <BreakdownRow label="Total" value={breakdown.total} bold />
                        </View>
                      )}

                      <TouchableOpacity
                        style={styles.payBtn}
                        onPress={() => openPayModal(bill)}>
                        <MaterialCommunityIcons name="wallet-outline" size={18} color={AppColors.white} />
                        <Text style={styles.payBtnText}>Pay Now</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </>
            )}

            {/* Bills pending staff finalisation */}
            {pendingStaff.length > 0 && (
              <>
                <Text style={[styles.sectionLabel, readyToPay.length > 0 && { marginTop: 20 }]}>
                  Pending Review
                </Text>
                {pendingStaff.map((bill) => (
                  <View key={bill.billing_id} style={[styles.card, styles.cardPending]}>
                    <View style={styles.cardRow}>
                      <View style={[styles.cardIcon, { backgroundColor: AppColors.surface }]}>
                        <MaterialCommunityIcons name="clock-outline" size={20} color={AppColors.textSecondary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardPendingLabel}>Awaiting Staff Finalisation</Text>
                        <Text style={styles.cardDate}>Bill #{bill.billing_id}</Text>
                      </View>
                      <StatusBadge status="Unpaid" />
                    </View>
                    <View style={styles.pendingNotice}>
                      <MaterialCommunityIcons name="information-outline" size={16} color={AppColors.primary} />
                      <Text style={styles.pendingNoticeText}>
                        Your bill is being prepared. You'll be notified once the total is ready.
                      </Text>
                    </View>
                  </View>
                ))}
              </>
            )}

            {/* Payment history */}
            {paid.length > 0 && (
              <>
                <Text style={[styles.sectionLabel, { marginTop: 20 }]}>Payment History</Text>
                {paid.map((bill) => (
                  <TouchableOpacity
                    key={bill.billing_id}
                    style={styles.card}
                    onPress={() => setReceipt(bill)}>
                    <View style={styles.cardRow}>
                      <View style={[styles.cardIcon, { backgroundColor: '#D1FAE5' }]}>
                        <MaterialCommunityIcons name="check-circle" size={20} color={AppColors.success} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardAmount}>
                          RM {Number(bill.total_amount).toFixed(2)}
                        </Text>
                        <Text style={styles.cardDesc}>
                          {bill.payment_method} · {bill.payment_date?.split('T')[0] ?? ''}
                        </Text>
                        <Text style={styles.cardDate}>Bill #{bill.billing_id}</Text>
                      </View>
                      <StatusBadge status="Paid" />
                    </View>
                  </TouchableOpacity>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Payment Method Modal */}
      <Modal visible={!!payModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Payment Method</Text>
              <TouchableOpacity onPress={() => { setPayModal(null); setSelectedMethod(''); }}>
                <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
              </TouchableOpacity>
            </View>

            {payModal && (() => {
              const breakdown = parseFeeBreakdown(payModal.description);
              return (
                <>
                  {breakdown ? (
                    <View style={styles.modalBreakdown}>
                      <BreakdownRow label="Consultation Fee" value={breakdown.consultationFee} />
                      <BreakdownRow label="Medicine" value={breakdown.medicineTotal} />
                      <BreakdownRow label="SST (6%)" value={breakdown.sst} divider />
                      <BreakdownRow label="Total" value={breakdown.total} bold />
                    </View>
                  ) : (
                    <Text style={styles.modalAmount}>
                      RM {Number(payModal.total_amount).toFixed(2)}
                    </Text>
                  )}
                </>
              );
            })()}

            <Text style={styles.methodsLabel}>Choose how to pay</Text>
            <View style={styles.methodsGrid}>
              {paymentMethods.map((method) => (
                <TouchableOpacity
                  key={method.id}
                  style={[styles.methodCard, selectedMethod === method.id && styles.methodCardActive]}
                  onPress={() => setSelectedMethod(method.id)}>
                  <MaterialCommunityIcons
                    name={method.icon}
                    size={28}
                    color={selectedMethod === method.id ? AppColors.white : AppColors.primary}
                  />
                  <Text style={[styles.methodLabel, selectedMethod === method.id && styles.methodLabelActive]}>
                    {method.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.confirmPayBtn, (!selectedMethod || payLoading) && { opacity: 0.5 }]}
              onPress={handlePay}
              disabled={!selectedMethod || payLoading}>
              {payLoading ? (
                <ActivityIndicator color={AppColors.white} />
              ) : (
                <>
                  <MaterialCommunityIcons name="check-circle-outline" size={20} color={AppColors.white} />
                  <Text style={styles.confirmPayBtnText}>Confirm Payment</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Receipt Modal */}
      <Modal visible={!!receipt} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.receiptContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.receiptHeader}>
              <View style={styles.receiptCheckmark}>
                <MaterialCommunityIcons name="check" size={32} color={AppColors.white} />
              </View>
              <Text style={styles.receiptTitle}>Payment Successful</Text>
              <Text style={styles.receiptSubtitle}>Thank you for your payment</Text>
            </View>

            {receipt && (
              <View style={styles.receiptDetails}>
                <ReceiptRow label="Amount" value={`RM ${Number(receipt.total_amount).toFixed(2)}`} />
                <ReceiptRow label="Method" value={receipt.payment_method || '-'} />
                <ReceiptRow label="Date" value={receipt.payment_date?.split('T')[0] ?? '-'} />
                <ReceiptRow label="Bill #" value={`${receipt.billing_id}`} />
              </View>
            )}

            <TouchableOpacity style={styles.receiptCloseBtn} onPress={() => setReceipt(null)}>
              <Text style={styles.receiptCloseBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function BreakdownRow({
  label,
  value,
  bold,
  divider,
}: {
  label: string;
  value: string | null;
  bold?: boolean;
  divider?: boolean;
}) {
  return (
    <View style={[styles.breakdownRow, divider && styles.breakdownDivider]}>
      <Text style={[styles.breakdownLabel, bold && styles.breakdownLabelBold]}>{label}</Text>
      <Text style={[styles.breakdownValue, bold && styles.breakdownValueBold]}>
        {value ?? '-'}
      </Text>
    </View>
  );
}

function ReceiptRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.receiptRow}>
      <Text style={styles.receiptLabel}>{label}</Text>
      <Text style={styles.receiptValue}>{value}</Text>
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
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: AppColors.textSecondary },
  sectionLabel: { fontSize: 16, fontWeight: '700', color: AppColors.text, marginBottom: 12 },

  card: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  cardReady: { borderColor: '#FCD34D', borderWidth: 1.5 },
  cardPending: { opacity: 0.85 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: AppColors.errorLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardAmount: { fontSize: 17, fontWeight: '700', color: AppColors.text },
  cardPendingLabel: { fontSize: 14, fontWeight: '600', color: AppColors.textSecondary },
  cardDesc: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  cardDate: { fontSize: 12, color: AppColors.textLight, marginTop: 2 },

  // Fee breakdown inside card
  breakdownBlock: {
    marginTop: 12,
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  breakdownDivider: {
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
    paddingTop: 8,
    marginTop: 2,
  },
  breakdownLabel: { fontSize: 13, color: AppColors.textSecondary },
  breakdownLabelBold: { fontWeight: '700', color: AppColors.text, fontSize: 14 },
  breakdownValue: { fontSize: 13, fontWeight: '600', color: AppColors.text },
  breakdownValueBold: { fontWeight: '800', color: AppColors.primary, fontSize: 15 },

  // Pending notice
  pendingNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 12,
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    padding: 10,
  },
  pendingNoticeText: {
    flex: 1,
    fontSize: 13,
    color: AppColors.primary,
    lineHeight: 18,
  },

  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppColors.primary,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 14,
  },
  payBtnText: { color: AppColors.white, fontSize: 15, fontWeight: '700' },

  // Payment Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: AppColors.text },
  modalAmount: {
    fontSize: 26,
    fontWeight: '800',
    color: AppColors.primary,
    textAlign: 'center',
    marginBottom: 16,
  },
  modalBreakdown: {
    backgroundColor: AppColors.surface,
    borderRadius: 14,
    padding: 14,
    gap: 6,
    marginBottom: 16,
  },
  methodsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.textSecondary,
    marginBottom: 12,
  },
  methodsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  methodCard: {
    width: '47%',
    backgroundColor: AppColors.surface,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: AppColors.border,
  },
  methodCardActive: {
    backgroundColor: AppColors.primary,
    borderColor: AppColors.primary,
  },
  methodLabel: { fontSize: 13, fontWeight: '600', color: AppColors.text },
  methodLabelActive: { color: AppColors.white },
  confirmPayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppColors.primary,
    paddingVertical: 15,
    borderRadius: 14,
  },
  confirmPayBtnText: { color: AppColors.white, fontSize: 16, fontWeight: '700' },

  // Receipt Modal
  receiptContent: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
  },
  receiptHeader: { alignItems: 'center', marginBottom: 24 },
  receiptCheckmark: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: AppColors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  receiptTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  receiptSubtitle: { fontSize: 14, color: AppColors.textSecondary, marginTop: 4 },
  receiptDetails: { gap: 0 },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  receiptLabel: { fontSize: 14, color: AppColors.textSecondary },
  receiptValue: { fontSize: 14, fontWeight: '600', color: AppColors.text },
  receiptCloseBtn: {
    backgroundColor: AppColors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  receiptCloseBtnText: { color: AppColors.white, fontSize: 16, fontWeight: '700' },
});
