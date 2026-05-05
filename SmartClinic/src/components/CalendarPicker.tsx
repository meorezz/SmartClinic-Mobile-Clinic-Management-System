import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { AppColors } from '@/constants/colors';

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Convert internal YYYY-MM-DD → display dd-mm-yyyy */
export function toDisplayFormat(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}-${m}-${y}`;
}

/** Convert display dd-mm-yyyy → internal YYYY-MM-DD */
export function toInternalFormat(displayStr: string): string {
  if (!displayStr || displayStr.length < 10) return '';
  const [d, m, y] = displayStr.split('-');
  return `${y}-${m}-${d}`;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// ── Types ─────────────────────────────────────────────────────────────────────

interface CalendarPickerProps {
  /** Current value in YYYY-MM-DD format */
  value: string;
  /** Called with new value in YYYY-MM-DD format */
  onChange: (value: string) => void;
  placeholder?: string;
  /** Optional style override for the trigger row */
  containerStyle?: ViewStyle;
  /** Earliest selectable date in YYYY-MM-DD format */
  minDate?: string;
  /** Latest selectable date in YYYY-MM-DD format */
  maxDate?: string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function CalendarPicker({
  value,
  onChange,
  placeholder = 'DD-MM-YYYY',
  containerStyle,
  minDate,
  maxDate,
}: CalendarPickerProps) {
  const today = new Date();
  const todayStr = (() => {
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  })();

  const [visible, setVisible] = useState(false);
  const [viewYear, setViewYear] = useState(() => {
    const d = value ? new Date(value + 'T00:00:00') : today;
    return d.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const d = value ? new Date(value + 'T00:00:00') : today;
    return d.getMonth();
  });

  const openCalendar = () => {
    const d = value ? new Date(value + 'T00:00:00') : today;
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setVisible(true);
  };

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
  };

  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
  };

  const handleDayPress = (day: number) => {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    const dateStr = `${viewYear}-${mm}-${dd}`;
    onChange(dateStr);
    setVisible(false);
  };

  const handleClear = () => {
    onChange('');
    setVisible(false);
  };

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();

  const renderCells = () => {
    const cells: React.ReactNode[] = [];

    // Leading empty cells
    for (let i = 0; i < firstDay; i++) {
      cells.push(<View key={`empty-${i}`} style={styles.dayCell} />);
    }

    // Day cells
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(viewMonth + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const dateStr = `${viewYear}-${mm}-${dd}`;
      const isSelected = value === dateStr;
      const isToday = todayStr === dateStr;
      const isDisabled =
        (minDate ? dateStr < minDate : false) ||
        (maxDate ? dateStr > maxDate : false);

      cells.push(
        <TouchableOpacity
          key={d}
          style={[
            styles.dayCell,
            isSelected && styles.dayCellSelected,
            isToday && !isSelected && styles.dayCellToday,
          ]}
          onPress={() => !isDisabled && handleDayPress(d)}
          activeOpacity={isDisabled ? 1 : 0.75}>
          <Text
            style={[
              styles.dayText,
              isSelected && styles.dayTextSelected,
              isToday && !isSelected && styles.dayTextToday,
              isDisabled && styles.dayTextDisabled,
            ]}>
            {d}
          </Text>
        </TouchableOpacity>
      );
    }

    return cells;
  };

  return (
    <>
      {/* ── Trigger Row ── */}
      <TouchableOpacity
        style={[styles.triggerRow, containerStyle]}
        onPress={openCalendar}
        activeOpacity={0.8}>
        <Ionicons name="calendar-outline" size={20} color={AppColors.primary} />
        <Text style={[styles.triggerText, !value && styles.triggerPlaceholder]}>
          {value ? toDisplayFormat(value) : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={AppColors.textLight} />
      </TouchableOpacity>

      {/* ── Calendar Modal ── */}
      <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
        <Pressable style={styles.backdrop} onPress={() => setVisible(false)}>
          <Pressable style={styles.calModal} onPress={(e) => e.stopPropagation()}>

            {/* Header: month/year + nav arrows */}
            <View style={styles.calHeader}>
              <TouchableOpacity onPress={prevMonth} style={styles.navBtn} activeOpacity={0.7}>
                <Ionicons name="chevron-back" size={20} color={AppColors.primary} />
              </TouchableOpacity>
              <Text style={styles.calMonthYear}>
                {MONTHS[viewMonth]} {viewYear}
              </Text>
              <TouchableOpacity onPress={nextMonth} style={styles.navBtn} activeOpacity={0.7}>
                <Ionicons name="chevron-forward" size={20} color={AppColors.primary} />
              </TouchableOpacity>
            </View>

            {/* Weekday labels */}
            <View style={styles.weekRow}>
              {WEEKDAYS.map((w) => (
                <Text key={w} style={styles.weekLabel}>{w}</Text>
              ))}
            </View>

            {/* Days grid */}
            <View style={styles.daysGrid}>
              {renderCells()}
            </View>

            {/* Footer */}
            <View style={styles.footer}>
              <TouchableOpacity style={styles.todayBtn} onPress={() => {
                const d = today;
                setViewYear(d.getFullYear());
                setViewMonth(d.getMonth());
              }} activeOpacity={0.7}>
                <Text style={styles.todayBtnText}>Today</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.clearBtn} onPress={handleClear} activeOpacity={0.7}>
                <Text style={styles.clearBtnText}>Clear</Text>
              </TouchableOpacity>
            </View>

          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const DAY_CELL_SIZE = '14.2857%' as any;

const styles = StyleSheet.create({
  // Trigger
  triggerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.white,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    borderWidth: 1.5,
    borderColor: AppColors.border,
  },
  triggerText: {
    flex: 1,
    fontSize: 15,
    color: AppColors.text,
  },
  triggerPlaceholder: {
    color: AppColors.textLight,
  },

  // Backdrop + Modal
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 15, 73, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  calModal: {
    backgroundColor: AppColors.white,
    borderRadius: 24,
    padding: 20,
    width: '100%',
    maxWidth: 360,
    shadowColor: AppColors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },

  // Calendar header
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: AppColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calMonthYear: {
    fontSize: 16,
    fontWeight: '700',
    color: AppColors.text,
    letterSpacing: 0.2,
  },

  // Weekday row
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekLabel: {
    width: DAY_CELL_SIZE,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: AppColors.textLight,
    paddingVertical: 4,
  },

  // Days grid
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: DAY_CELL_SIZE,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  dayCellSelected: {
    backgroundColor: AppColors.primary,
  },
  dayCellToday: {
    borderWidth: 1.5,
    borderColor: AppColors.primary,
  },
  dayText: {
    fontSize: 14,
    fontWeight: '500',
    color: AppColors.text,
  },
  dayTextSelected: {
    color: AppColors.white,
    fontWeight: '700',
  },
  dayTextToday: {
    color: AppColors.primary,
    fontWeight: '700',
  },
  dayTextDisabled: {
    color: AppColors.border,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  todayBtn: {
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  todayBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: AppColors.primary,
  },
  clearBtn: {
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 999,
  },
  clearBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.textSecondary,
  },
});
