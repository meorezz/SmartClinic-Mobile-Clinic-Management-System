import { Ionicons } from '@expo/vector-icons';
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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { AppColors } from '@/constants/colors';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import * as api from '@/services/api';
import type { Billing } from '@/types';

const paymentMethods = [
  { id: 'DuitNow QR', label: 'DuitNow QR', icon: 'qr-code-outline' as const },
  { id: 'Touch N Go', label: 'Touch N Go', icon: 'phone-portrait-outline' as const },
  { id: 'Card', label: 'Card', icon: 'card-outline' as const },
  { id: 'Cash', label: 'Cash', icon: 'cash-outline' as const },
];

export default function PatientBilling() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [billings, setBillings] = useState<Billing[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [payModal, setPayModal] = useState<Billing | null>(null);
  const [receipt, setReceipt] = useState<Billing | null>(null);

  const loadData = useCallback(async () => {
    if (!user?.patient?.patient_id) return;
    try {
      const data = await api.getPatientBillings(user.patient.patient_id);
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

  const handlePay = async (method: string) => {
    if (!payModal) return;
    try {
      const updated = await api.payBilling(payModal.billing_id, method);
      Alert.alert('Payment Successful', 'Your payment has been processed.');
      setPayModal(null);
      setReceipt(updated);
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const unpaid = billings.filter((b) => b.payment_status === 'Unpaid');
  const paid = billings.filter((b) => b.payment_status === 'Paid');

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
            <Ionicons name="receipt-outline" size={48} color={AppColors.textLight} />
            <Text style={styles.emptyText}>No bills yet</Text>
          </View>
        ) : (
          <>
            {unpaid.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>Unpaid Bills</Text>
                {unpaid.map((bill) => (
                  <View key={bill.billing_id} style={styles.card}>
                    <View style={styles.cardRow}>
                      <View style={styles.cardIcon}>
                        <Ionicons name="receipt-outline" size={20} color={AppColors.error} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardAmount}>
                          RM {Number(bill.total_amount).toFixed(2)}
                        </Text>
                        {bill.description && (
                          <Text style={styles.cardDesc}>{bill.description}</Text>
                        )}
                        <Text style={styles.cardDate}>{bill.created_at}</Text>
                      </View>
                      <StatusBadge status={bill.payment_status} />
                    </View>
                    <TouchableOpacity
                      style={styles.payBtn}
                      onPress={() => setPayModal(bill)}>
                      <Text style={styles.payBtnText}>Pay Now</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}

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
                        <Ionicons name="checkmark-circle" size={20} color={AppColors.success} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardAmount}>
                          RM {Number(bill.total_amount).toFixed(2)}
                        </Text>
                        <Text style={styles.cardDesc}>
                          {bill.payment_method} - {bill.payment_date}
                        </Text>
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
              <TouchableOpacity onPress={() => setPayModal(null)}>
                <Ionicons name="close" size={24} color={AppColors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalAmount}>
              Total: RM {payModal ? Number(payModal.total_amount).toFixed(2) : '0.00'}
            </Text>
            <View style={styles.methodsGrid}>
              {paymentMethods.map((method) => (
                <TouchableOpacity
                  key={method.id}
                  style={styles.methodCard}
                  onPress={() => handlePay(method.id)}>
                  <Ionicons name={method.icon} size={28} color={AppColors.primary} />
                  <Text style={styles.methodLabel}>{method.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* Receipt Modal */}
      <Modal visible={!!receipt} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.receiptContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.receiptHeader}>
              <View style={styles.receiptCheckmark}>
                <Ionicons name="checkmark" size={32} color={AppColors.white} />
              </View>
              <Text style={styles.receiptTitle}>Payment Receipt</Text>
            </View>

            {receipt && (
              <View style={styles.receiptDetails}>
                <ReceiptRow label="Amount" value={`RM ${Number(receipt.total_amount).toFixed(2)}`} />
                <ReceiptRow label="Status" value={receipt.payment_status} />
                <ReceiptRow label="Method" value={receipt.payment_method || '-'} />
                <ReceiptRow label="Date" value={receipt.payment_date || '-'} />
                <ReceiptRow label="Bill ID" value={`#${receipt.billing_id}`} />
                {receipt.description && (
                  <ReceiptRow label="Description" value={receipt.description} />
                )}
              </View>
            )}

            <TouchableOpacity style={styles.receiptCloseBtn} onPress={() => setReceipt(null)}>
              <Text style={styles.receiptCloseBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  cardDesc: { fontSize: 13, color: AppColors.textSecondary, marginTop: 2 },
  cardDate: { fontSize: 12, color: AppColors.textLight, marginTop: 2 },
  payBtn: {
    backgroundColor: AppColors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  payBtnText: { color: AppColors.white, fontSize: 15, fontWeight: '600' },

  // Payment Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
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
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: AppColors.text },
  modalAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: AppColors.primary,
    textAlign: 'center',
    marginVertical: 20,
  },
  methodsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  methodCard: {
    width: '47%',
    backgroundColor: AppColors.surface,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  methodLabel: { fontSize: 14, fontWeight: '600', color: AppColors.text },

  // Receipt Modal
  receiptContent: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  receiptHeader: { alignItems: 'center', marginBottom: 24 },
  receiptCheckmark: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: AppColors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  receiptTitle: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  receiptDetails: { gap: 14 },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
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
