import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CalendarPicker } from '@/components/CalendarPicker';
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '@/constants/colors';
import * as api from '@/services/api';
import type { AppointmentSummaryReport, RevenueReport, PatientVisitsReport } from '@/types';

type ReportType = 'appointment' | 'revenue' | 'visits';

export default function StaffReports() {
  const insets = useSafeAreaInsets();
  const [selectedType, setSelectedType] = useState<ReportType>('appointment');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);

  const [appointmentReport, setAppointmentReport] = useState<AppointmentSummaryReport | null>(null);
  const [revenueReport, setRevenueReport] = useState<RevenueReport | null>(null);
  const [visitsReport, setVisitsReport] = useState<PatientVisitsReport | null>(null);

  const reportTypes: { type: ReportType; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
    { type: 'appointment', label: 'Appointment\nSummary', icon: 'calendar-outline' },
    { type: 'revenue', label: 'Revenue\nReport', icon: 'cash' },
    { type: 'visits', label: 'Patient\nVisits', icon: 'account-group-outline' },
  ];

  const handleGenerate = async () => {
    setLoading(true);
    setAppointmentReport(null);
    setRevenueReport(null);
    setVisitsReport(null);

    try {
      const sd = startDate || undefined;
      const ed = endDate || undefined;

      if (selectedType === 'appointment') {
        const data = await api.getAppointmentSummary(sd, ed);
        setAppointmentReport(data);
      } else if (selectedType === 'revenue') {
        const data = await api.getRevenueReport(sd, ed);
        setRevenueReport(data);
      } else {
        const data = await api.getPatientVisitsReport(sd, ed);
        setVisitsReport(data);
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reports</Text>
        <Text style={styles.headerSub}>Generate clinic operation reports</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 80 }}
        keyboardShouldPersistTaps="handled">
        {/* Report Type Selector */}
        <Text style={styles.sectionLabel}>Report Type</Text>
        <View style={styles.typesRow}>
          {reportTypes.map((rt) => (
            <TouchableOpacity
              key={rt.type}
              style={[styles.typeCard, selectedType === rt.type && styles.typeCardActive]}
              onPress={() => setSelectedType(rt.type)}>
              <MaterialCommunityIcons
                name={rt.icon}
                size={22}
                color={selectedType === rt.type ? AppColors.white : AppColors.primary}
              />
              <Text style={[styles.typeLabel, selectedType === rt.type && styles.typeLabelActive]}>
                {rt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Date Range */}
        <Text style={styles.sectionLabel}>Date Range (Optional)</Text>
        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.dateLabel}>Start Date</Text>
            <CalendarPicker
              value={startDate}
              onChange={setStartDate}
              placeholder="DD-MM-YYYY"
              containerStyle={styles.datePickerContainer}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.dateLabel}>End Date</Text>
            <CalendarPicker
              value={endDate}
              onChange={setEndDate}
              placeholder="DD-MM-YYYY"
              containerStyle={styles.datePickerContainer}
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.generateBtn, loading && { opacity: 0.7 }]}
          onPress={handleGenerate}
          disabled={loading}>
          {loading ? (
            <ActivityIndicator color={AppColors.white} />
          ) : (
            <>
              <MaterialCommunityIcons name="file-document-outline" size={20} color={AppColors.white} />
              <Text style={styles.generateBtnText}>Generate Report</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Appointment Summary Report */}
        {appointmentReport && (
          <View style={styles.reportCard}>
            <Text style={styles.reportTitle}>Appointment Summary</Text>
            <Text style={styles.reportGenerated}>
              Generated: {appointmentReport.generated_at}
            </Text>

            <View style={styles.reportStatRow}>
              <View style={styles.reportStat}>
                <Text style={styles.reportStatNumber}>
                  {appointmentReport.total_appointments}
                </Text>
                <Text style={styles.reportStatLabel}>Total Appointments</Text>
              </View>
            </View>

            <Text style={styles.reportSubTitle}>Breakdown by Status</Text>
            {Object.entries(appointmentReport.by_status).map(([status, count]) => (
              <View key={status} style={styles.reportRow}>
                <Text style={styles.reportRowLabel}>{status}</Text>
                <Text style={styles.reportRowValue}>{count}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Revenue Report */}
        {revenueReport && (
          <View style={styles.reportCard}>
            <Text style={styles.reportTitle}>Revenue Report</Text>
            <Text style={styles.reportGenerated}>
              Generated: {revenueReport.generated_at}
            </Text>

            <View style={styles.reportStatRow}>
              <View style={[styles.reportStat, { borderLeftColor: AppColors.success }]}>
                <Text style={[styles.reportStatNumber, { color: AppColors.success }]}>
                  RM {Number(revenueReport.total_revenue).toFixed(2)}
                </Text>
                <Text style={styles.reportStatLabel}>Total Revenue</Text>
              </View>
              <View style={[styles.reportStat, { borderLeftColor: AppColors.error }]}>
                <Text style={[styles.reportStatNumber, { color: AppColors.error }]}>
                  RM {Number(revenueReport.total_unpaid).toFixed(2)}
                </Text>
                <Text style={styles.reportStatLabel}>Total Unpaid</Text>
              </View>
            </View>

            {Object.keys(revenueReport.by_payment_method).length > 0 && (
              <>
                <Text style={styles.reportSubTitle}>By Payment Method</Text>
                {Object.entries(revenueReport.by_payment_method).map(([method, amt]) => (
                  <View key={method} style={styles.reportRow}>
                    <Text style={styles.reportRowLabel}>{method}</Text>
                    <Text style={styles.reportRowValue}>RM {Number(amt).toFixed(2)}</Text>
                  </View>
                ))}
              </>
            )}
          </View>
        )}

        {/* Patient Visits Report */}
        {visitsReport && (
          <View style={styles.reportCard}>
            <Text style={styles.reportTitle}>Patient Visits Report</Text>
            <Text style={styles.reportGenerated}>
              Generated: {visitsReport.generated_at}
            </Text>

            <View style={styles.reportStatRow}>
              <View style={styles.reportStat}>
                <Text style={styles.reportStatNumber}>
                  {visitsReport.total_patients}
                </Text>
                <Text style={styles.reportStatLabel}>Total Patients</Text>
              </View>
            </View>

            <Text style={styles.reportSubTitle}>Patient Visit Counts</Text>
            {(visitsReport.patients ?? []).map((p) => (
              <View key={p.patient_id} style={styles.reportRow}>
                <Text style={styles.reportRowLabel}>{p.full_name}</Text>
                <Text style={styles.reportRowValue}>{p.visit_count} visits</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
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
  headerSub: { fontSize: 13, color: AppColors.textSecondary, marginTop: 4 },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 12,
    marginTop: 8,
  },
  typesRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  typeCard: {
    flex: 1,
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: AppColors.border,
  },
  typeCardActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  typeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: AppColors.text,
    textAlign: 'center',
    lineHeight: 16,
  },
  typeLabelActive: { color: AppColors.white },
  dateRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  dateLabel: { fontSize: 12, color: AppColors.textSecondary, marginBottom: 6 },
  datePickerContainer: {
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  generateBtn: {
    flexDirection: 'row',
    backgroundColor: AppColors.primary,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
  },
  generateBtnText: { color: AppColors.white, fontSize: 16, fontWeight: '700' },

  // Report display
  reportCard: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 20,
    marginTop: 8,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  reportTitle: { fontSize: 18, fontWeight: '700', color: AppColors.text },
  reportGenerated: { fontSize: 12, color: AppColors.textLight, marginTop: 4, marginBottom: 16 },
  reportStatRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  reportStat: {
    flex: 1,
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    padding: 14,
    borderLeftWidth: 3,
    borderLeftColor: AppColors.primary,
  },
  reportStatNumber: { fontSize: 22, fontWeight: '700', color: AppColors.text },
  reportStatLabel: { fontSize: 12, color: AppColors.textSecondary, marginTop: 4 },
  reportSubTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
    marginBottom: 10,
    marginTop: 4,
  },
  reportRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  reportRowLabel: { fontSize: 14, color: AppColors.textSecondary },
  reportRowValue: { fontSize: 14, fontWeight: '600', color: AppColors.text },
});
