import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AppColors } from '@/constants/colors';

/**
 * Status badge palette tuned to match the Figma kit's pill chips:
 * soft tinted backgrounds with strong colored text.
 */
const statusColors: Record<string, { bg: string; text: string }> = {
  Pending:   { bg: '#FFF4DC', text: '#C7891A' },
  Confirmed: { bg: '#DFF6E8', text: '#06A357' },
  Cancelled: { bg: '#FFE5E5', text: '#E53935' },
  Completed: { bg: '#E6E3FA', text: '#1E0E62' },
  Paid:      { bg: '#DFF6E8', text: '#06A357' },
  Unpaid:    { bg: '#FFE5E5', text: '#E53935' },
  Partial:   { bg: '#FFF4DC', text: '#C7891A' },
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
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
