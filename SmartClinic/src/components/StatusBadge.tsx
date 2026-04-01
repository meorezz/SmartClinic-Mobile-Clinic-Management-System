import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AppColors } from '@/constants/colors';

const statusColors: Record<string, { bg: string; text: string }> = {
  Pending: { bg: '#FEF3C7', text: '#B45309' },
  Confirmed: { bg: '#D1FAE5', text: '#047857' },
  Cancelled: { bg: '#FEE2E2', text: '#DC2626' },
  Completed: { bg: '#E0F2FE', text: '#0369A1' },
  Paid: { bg: '#D1FAE5', text: '#047857' },
  Unpaid: { bg: '#FEE2E2', text: '#DC2626' },
  Partial: { bg: '#FEF3C7', text: '#B45309' },
};

export function StatusBadge({ status }: { status: string }) {
  const colors = statusColors[status] || { bg: AppColors.surface, text: AppColors.text };
  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
      <Text style={[styles.text, { color: colors.text }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
