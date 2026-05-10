import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { AppColors } from '@/constants/colors';

// ── Helpers ───────────────────────────────────────────────────────────────────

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

// ── Types ──────────────────────────────────────────────────────────────────────

interface CalendarPickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  containerStyle?: ViewStyle;
  minDate?: string;
  maxDate?: string;
  /** First year in year picker (default 1900) */
  minYear?: number;
  /** Last year in year picker (default: current year) */
  maxYear?: number;
}

// ── Component ──────────────────────────────────────────────────────────────────

export function CalendarPicker({
  value,
  onChange,
  placeholder = 'DD-MM-YYYY',
  containerStyle,
  minDate,
  maxDate,
  minYear,
  maxYear,
}: CalendarPickerProps) {
  const today = new Date();
  const todayStr = (() => {
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  })();

  const resolvedMinYear = minYear ?? 1900;
  const resolvedMaxYear = maxYear ?? today.getFullYear();

  const [visible, setVisible] = useState(false);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const yearScrollRef = useRef<ScrollView>(null);

  const [viewYear, setViewYear] = useState(() => {
    const d = value ? new Date(value + 'T00:00:00') : today;
    return d.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const d = value ? new Date(value + 'T00:00:00') : today;
    return d.getMonth();
  });

  const isPickerOpen = showYearPicker || showMonthPicker;

  const openCalendar = () => {
    const d = value ? new Date(value + 'T00:00:00') : today;
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setShowYearPicker(false);
    setShowMonthPicker(false);
    setVisible(true);
  };

  const toggleYearPicker = () => {
    setShowYearPicker((prev) => !prev);
    setShowMonthPicker(false);
  };

  const toggleMonthPicker = () => {
    setShowMonthPicker((prev) => !prev);
    setShowYearPicker(false);
  };

  const handleYearSelect = (year: number) => {
    setViewYear(year);
    setShowYearPicker(false);
  };

  const handleMonthSelect = (monthIndex: number) => {
    setViewMonth(monthIndex);
    setShowMonthPicker(false);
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

  // Build year list newest-first
  const yearList: number[] = [];
  for (let y = resolvedMaxYear; y >= resolvedMinYear; y--) {
    yearList.push(y);
  }

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();

  const renderCells = () => {
    const cells: React.ReactNode[] = [];

    for (let i = 0; i < firstDay; i++) {
      cells.push(<View key={`empty-${i}`} style={styles.dayCell} />);
    }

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
        <MaterialCommunityIcons name="calendar-outline" size={20} color={AppColors.primary} />
        <Text style={[styles.triggerText, !value && styles.triggerPlaceholder]}>
          {value ? toDisplayFormat(value) : placeholder}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={16} color={AppColors.textLight} />
      </TouchableOpacity>

      {/* ── Calendar Modal ── */}
      <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
        <Pressable style={styles.backdrop} onPress={() => setVisible(false)}>
          <Pressable style={styles.calModal} onPress={(e) => e.stopPropagation()}>

            {/* Header row */}
            <View style={styles.calHeader}>
              <TouchableOpacity
                onPress={prevMonth}
                style={[styles.navBtn, isPickerOpen && styles.navBtnDisabled]}
                activeOpacity={isPickerOpen ? 1 : 0.7}
                disabled={isPickerOpen}>
                <MaterialCommunityIcons
                  name="chevron-left"
                  size={20}
                  color={isPickerOpen ? AppColors.border : AppColors.primary}
                />
              </TouchableOpacity>

              <View style={styles.monthYearRow}>
                {/* Month chip */}
                <TouchableOpacity
                  onPress={toggleMonthPicker}
                  activeOpacity={0.75}
                  style={[
                    styles.monthYearChip,
                    showMonthPicker && styles.monthYearChipActive,
                  ]}>
                  <Text style={[
                    styles.calMonthYear,
                    showMonthPicker && styles.calMonthYearActive,
                  ]}>
                    {MONTHS[viewMonth]}
                  </Text>
                  <MaterialCommunityIcons
                    name={showMonthPicker ? 'chevron-up' : 'chevron-down'}
                    size={13}
                    color={showMonthPicker ? AppColors.white : AppColors.primary}
                    style={{ marginLeft: 3 }}
                  />
                </TouchableOpacity>

                {/* Year chip */}
                <TouchableOpacity
                  onPress={toggleYearPicker}
                  activeOpacity={0.75}
                  style={[
                    styles.monthYearChip,
                    showYearPicker && styles.monthYearChipActive,
                  ]}>
                  <Text style={[
                    styles.calMonthYear,
                    showYearPicker && styles.calMonthYearActive,
                  ]}>
                    {viewYear}
                  </Text>
                  <MaterialCommunityIcons
                    name={showYearPicker ? 'chevron-up' : 'chevron-down'}
                    size={13}
                    color={showYearPicker ? AppColors.white : AppColors.primary}
                    style={{ marginLeft: 3 }}
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={nextMonth}
                style={[styles.navBtn, isPickerOpen && styles.navBtnDisabled]}
                activeOpacity={isPickerOpen ? 1 : 0.7}
                disabled={isPickerOpen}>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={20}
                  color={isPickerOpen ? AppColors.border : AppColors.primary}
                />
              </TouchableOpacity>
            </View>

            {/* ── Month Picker ── */}
            {showMonthPicker ? (
              <View style={styles.monthPickerGrid}>
                {MONTHS.map((month, idx) => {
                  const isSelected = idx === viewMonth;
                  return (
                    <TouchableOpacity
                      key={month}
                      style={[styles.monthCell, isSelected && styles.monthCellSelected]}
                      onPress={() => handleMonthSelect(idx)}
                      activeOpacity={0.75}>
                      <Text style={[
                        styles.monthCellText,
                        isSelected && styles.monthCellTextSelected,
                      ]}>
                        {month.slice(0, 3)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

            ) : showYearPicker ? (
              /* ── Year Picker ── */
              <ScrollView
                ref={yearScrollRef}
                style={styles.yearPickerScroll}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.yearPickerGrid}>
                {yearList.map((year) => {
                  const isSelected = year === viewYear;
                  return (
                    <TouchableOpacity
                      key={year}
                      style={[styles.yearCell, isSelected && styles.yearCellSelected]}
                      onPress={() => handleYearSelect(year)}
                      activeOpacity={0.75}>
                      <Text style={[styles.yearText, isSelected && styles.yearTextSelected]}>
                        {year}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

            ) : (
              /* ── Calendar Grid ── */
              <>
                <View style={styles.weekRow}>
                  {WEEKDAYS.map((w) => (
                    <Text key={w} style={styles.weekLabel}>{w}</Text>
                  ))}
                </View>
                <View style={styles.daysGrid}>
                  {renderCells()}
                </View>
              </>
            )}

            {/* Footer */}
            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.todayBtn}
                onPress={() => {
                  setViewYear(today.getFullYear());
                  setViewMonth(today.getMonth());
                  setShowYearPicker(false);
                  setShowMonthPicker(false);
                }}
                activeOpacity={0.7}>
                <Text style={styles.todayBtnText}>Today</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={handleClear}
                activeOpacity={0.7}>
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

  // Header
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
  navBtnDisabled: {
    opacity: 0.4,
  },
  monthYearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  monthYearChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: AppColors.surface,
  },
  monthYearChipActive: {
    backgroundColor: AppColors.primary,
  },
  calMonthYear: {
    fontSize: 15,
    fontWeight: '700',
    color: AppColors.text,
    letterSpacing: 0.2,
  },
  calMonthYearActive: {
    color: AppColors.white,
  },

  // Month picker (3-column grid)
  monthPickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    paddingVertical: 6,
    marginBottom: 4,
  },
  monthCell: {
    width: '33.333%',
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
    marginVertical: 2,
  },
  monthCellSelected: {
    backgroundColor: AppColors.primary,
  },
  monthCellText: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
  },
  monthCellTextSelected: {
    color: AppColors.white,
    fontWeight: '700',
  },

  // Year picker (4-column scrollable grid)
  yearPickerScroll: {
    maxHeight: 220,
    marginBottom: 4,
  },
  yearPickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    paddingVertical: 4,
  },
  yearCell: {
    width: '25%',
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
    marginVertical: 2,
  },
  yearCellSelected: {
    backgroundColor: AppColors.primary,
  },
  yearText: {
    fontSize: 14,
    fontWeight: '500',
    color: AppColors.text,
  },
  yearTextSelected: {
    color: AppColors.white,
    fontWeight: '700',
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
