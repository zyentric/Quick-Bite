import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useThemeColors } from '../../theme/colors';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

interface DobCalendarModalProps {
  visible: boolean;
  initialDob?: string;
  onClose: () => void;
  onConfirm: (formattedDob: string) => void;
}

export default function DobCalendarModal({
  visible,
  initialDob,
  onClose,
  onConfirm,
}: DobCalendarModalProps) {
  const colors = useThemeColors();
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [calYear, setCalYear] = useState(2000);
  const [calMonth, setCalMonth] = useState(0);
  const [calDay, setCalDay] = useState(1);

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: currentYear - 1930 + 1 }, (_, i) => currentYear - i);

  useEffect(() => {
    if (!visible) return;
    setShowYearPicker(false);
    const parts = (initialDob || '').replace(/\s+/g, '').split(/[\/\-]/);
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const y = parseInt(parts[2], 10);
      if (!isNaN(d) && !isNaN(m) && !isNaN(y) && y >= 1930 && y <= currentYear) {
        setCalDay(Math.min(31, Math.max(1, d)));
        setCalMonth(Math.min(11, Math.max(0, m - 1)));
        setCalYear(y);
      }
    }
  }, [visible, initialDob, currentYear]);

  const changeCalMonth = (delta: number) => {
    let nextM = calMonth + delta;
    let nextY = calYear;
    if (nextM < 0) {
      nextM = 11;
      nextY -= 1;
    } else if (nextM > 11) {
      nextM = 0;
      nextY += 1;
    }
    setCalMonth(nextM);
    setCalYear(Math.min(currentYear, Math.max(1930, nextY)));
  };

  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstWeekday = new Date(calYear, calMonth, 1).getDay();
  const calendarDays: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const handleConfirm = () => {
    const safeDay = Math.min(calDay, daysInMonth);
    const dd = String(safeDay).padStart(2, '0');
    const mm = String(calMonth + 1).padStart(2, '0');
    onConfirm(`${dd} / ${mm} / ${calYear}`);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Brand Header Preview */}
          <View style={[styles.headerBanner, { backgroundColor: colors.primary }]}>
            <Text style={styles.headerLabel}>Date of Birth</Text>
            <Text style={styles.headerDate}>
              {String(Math.min(calDay, daysInMonth)).padStart(2, '0')} {MONTH_NAMES[calMonth].slice(0, 3)} {calYear}
            </Text>
          </View>

          <View style={styles.body}>
            {/* Month & Year Controls */}
            <View style={styles.monthRow}>
              <TouchableOpacity
                style={[styles.navBtn, { backgroundColor: colors.inputBackground }]}
                onPress={() => changeCalMonth(-1)}
                activeOpacity={0.7}
              >
                <Text style={[styles.navBtnText, { color: colors.text }]}>‹</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.yearPill,
                  {
                    backgroundColor: showYearPicker ? 'rgba(232, 93, 34, 0.14)' : colors.inputBackground,
                    borderColor: showYearPicker ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setShowYearPicker((prev) => !prev)}
                activeOpacity={0.75}
              >
                <Text style={[styles.yearPillText, { color: showYearPicker ? colors.primary : colors.text }]}>
                  {MONTH_NAMES[calMonth]} {calYear}
                </Text>
                <Text style={[styles.yearArrow, { color: showYearPicker ? colors.primary : colors.textMuted }]}>
                  {showYearPicker ? '▲' : '▼'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.navBtn, { backgroundColor: colors.inputBackground }]}
                onPress={() => changeCalMonth(1)}
                activeOpacity={0.7}
              >
                <Text style={[styles.navBtnText, { color: colors.text }]}>›</Text>
              </TouchableOpacity>
            </View>

            {showYearPicker ? (
              <ScrollView style={styles.yearScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.yearGrid}>
                  {yearOptions.map((yr) => {
                    const isSelectedYr = yr === calYear;
                    return (
                      <TouchableOpacity
                        key={yr}
                        onPress={() => {
                          setCalYear(yr);
                          setShowYearPicker(false);
                        }}
                        style={[
                          styles.yearCell,
                          { backgroundColor: isSelectedYr ? colors.primary : colors.inputBackground },
                        ]}
                      >
                        <Text
                          style={[
                            styles.yearCellText,
                            {
                              fontWeight: isSelectedYr ? '800' : '600',
                              color: isSelectedYr ? '#FFFFFF' : colors.text,
                            },
                          ]}
                        >
                          {yr}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            ) : (
              <>
                <View style={styles.weekRow}>
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                    <Text key={d} style={[styles.weekLabel, { color: colors.textMuted }]}>
                      {d}
                    </Text>
                  ))}
                </View>

                <View style={styles.dayGrid}>
                  {calendarDays.map((day, idx) => {
                    const isSelected = day !== null && day === Math.min(calDay, daysInMonth);
                    return (
                      <TouchableOpacity
                        key={idx}
                        disabled={day === null}
                        onPress={() => day !== null && setCalDay(day)}
                        style={styles.daySlot}
                      >
                        <View
                          style={[
                            styles.dayCircle,
                            { backgroundColor: isSelected ? colors.primary : 'transparent' },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: isSelected ? '800' : '500',
                              color: day === null ? 'transparent' : isSelected ? '#FFFFFF' : colors.text,
                            }}
                          >
                            {day ?? ''}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {/* Custom Polished Cancel & Confirm Buttons */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[
                  styles.cancelBtn,
                  { backgroundColor: colors.inputBackground, borderColor: colors.border },
                ]}
                onPress={onClose}
                activeOpacity={0.75}
              >
                <Text style={[styles.cancelText, { color: colors.textMuted }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmBtn, { backgroundColor: colors.primary, shadowColor: colors.primary }]}
                onPress={handleConfirm}
                activeOpacity={0.85}
              >
                <Text style={styles.confirmText}>Confirm Date</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '92%',
    maxWidth: 380,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
  },
  headerBanner: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.85)',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  headerDate: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 4,
  },
  body: {
    padding: 18,
  },
  monthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navBtnText: {
    fontSize: 18,
    fontWeight: '700',
  },
  yearPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  yearPillText: {
    fontSize: 15,
    fontWeight: '800',
  },
  yearArrow: {
    fontSize: 11,
    fontWeight: '800',
  },
  yearScroll: {
    height: 220,
    marginBottom: 16,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  yearCell: {
    width: '22%',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  yearCellText: {
    fontSize: 13,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  daySlot: {
    width: '14.285%',
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
  },
  confirmBtn: {
    flex: 1.2,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
