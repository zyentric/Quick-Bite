import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  TextInput,
  Animated,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useThemeColors, ThemeColors } from '../../theme/colors';
import { PackageIcon, WarningTriangleIcon, DeliveryBikeIcon } from '../icons/DeliveryIcons';
import { LockIcon } from '../icons';
import { DeliveryOrder } from './DeliveryCard';

interface DeliveryConfirmModalProps {
  visible: boolean;
  order: DeliveryOrder | null;
  onClose: () => void;
  onConfirm: (pin: string) => void;
}

const PIN_LENGTH = 4;

export default function DeliveryConfirmModal({
  visible,
  order,
  onClose,
  onConfirm,
}: DeliveryConfirmModalProps) {
  const colors = useThemeColors();
  const styles = getStyles(colors);

  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const inputRefs = useRef<(TextInput | null)[]>([]);
  const scaleAnims = useRef(
    Array.from({ length: PIN_LENGTH }, () => new Animated.Value(1))
  ).current;

  useEffect(() => {
    if (visible) {
      setDigits(['', '', '', '']);
      setFocusedIndex(0);
      setErrorMsg('');
      const timer = setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  if (!order) return null;

  const isCOD = order.paymentStatus === 'Pending';
  const partnerEarning = Number(order.deliveryFee ?? 50);
  const pinValue = digits.join('');

  const triggerPop = (idx: number) => {
    scaleAnims[idx].setValue(0.88);
    Animated.spring(scaleAnims[idx], {
      toValue: 1,
      friction: 5,
      tension: 180,
      useNativeDriver: true,
    }).start();
  };

  const handleChangeDigit = (text: string, idx: number) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (errorMsg) setErrorMsg('');

    // Handle paste of full 4-digit PIN
    if (cleaned.length > 1) {
      const next = ['', '', '', ''];
      for (let i = 0; i < PIN_LENGTH; i++) {
        next[i] = cleaned[i] || '';
        if (next[i]) triggerPop(i);
      }
      setDigits(next);
      const lastFilled = Math.min(cleaned.length, PIN_LENGTH) - 1;
      inputRefs.current[lastFilled]?.focus();
      setFocusedIndex(lastFilled);
      return;
    }

    const next = [...digits];
    next[idx] = cleaned;
    setDigits(next);

    if (cleaned) {
      triggerPop(idx);
      if (idx < PIN_LENGTH - 1) {
        inputRefs.current[idx + 1]?.focus();
        setFocusedIndex(idx + 1);
      }
    }
  };

  const handleKeyPress = (e: any, idx: number) => {
    if (e.nativeEvent.key === 'Backspace' && !digits[idx] && idx > 0) {
      const next = [...digits];
      next[idx - 1] = '';
      setDigits(next);
      inputRefs.current[idx - 1]?.focus();
      setFocusedIndex(idx - 1);
    }
  };

  const handleConfirm = () => {
    if (pinValue.length !== PIN_LENGTH) {
      setErrorMsg('Please enter the complete 4-digit PIN');
      return;
    }
    setErrorMsg('');
    onConfirm(pinValue);
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>

        <View style={styles.modalContent}>
          <View style={styles.iconCircle}>
            <PackageIcon size={28} color={colors.primary} />
          </View>

          <Text style={styles.modalTitle}>Confirm Delivery with PIN</Text>

          <Text style={styles.modalMessage}>
            Ask the customer for their{' '}
            <Text style={{ fontWeight: '800', color: colors.text }}>
              4-digit Delivery PIN
            </Text>{' '}
            to complete order{' '}
            <Text style={{ fontWeight: '800', color: colors.text }}>
              #{order.id.slice(-6).toUpperCase()}
            </Text>
            .
          </Text>

          {/* 4-Box Animated PIN Input */}
          <View style={styles.pinContainer}>
            <View style={styles.pinHeaderRow}>
              <LockIcon size={14} color={colors.primary} />
              <Text style={styles.pinLabel}>Customer Delivery PIN</Text>
            </View>

            <View style={styles.pinBoxesRow}>
              {digits.map((digit, idx) => {
                const isFocused = focusedIndex === idx;
                const isFilled = digit.length === 1;
                return (
                  <Animated.View
                    key={idx}
                    style={[
                      styles.pinBoxWrap,
                      isFocused && styles.pinBoxWrapFocused,
                      isFilled && !isFocused && styles.pinBoxWrapFilled,
                      { transform: [{ scale: scaleAnims[idx] }] },
                    ]}
                  >
                    <TextInput
                      ref={(ref) => {
                        inputRefs.current[idx] = ref;
                      }}
                      style={styles.pinBoxInput}
                      value={digit}
                      onChangeText={(t) => handleChangeDigit(t, idx)}
                      onKeyPress={(e) => handleKeyPress(e, idx)}
                      onFocus={() => setFocusedIndex(idx)}
                      keyboardType="number-pad"
                      maxLength={4}
                      selectTextOnFocus
                      textAlign="center"
                      placeholder="•"
                      placeholderTextColor={colors.textMuted}
                    />
                  </Animated.View>
                );
              })}
            </View>

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
          </View>

          {/* Partner Earning Pill */}
          <View style={styles.earningPill}>
            <DeliveryBikeIcon size={15} color="#065F46" />
            <Text style={styles.earningPillText}>
              You earn ₹{partnerEarning.toFixed(0)} upon completing this delivery
            </Text>
          </View>

          {isCOD && (
            <View style={styles.codWarningBox}>
              <WarningTriangleIcon size={18} color="#E11D48" />
              <Text style={styles.codWarningText}>
                Collect ₹{order.totalAmount} in Cash from customer before confirming!
              </Text>
            </View>
          )}

          <View style={styles.modalButtonsRow}>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={onClose} activeOpacity={0.8}>
              <Text style={styles.modalCancelBtnText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modalConfirmBtn,
                {
                  backgroundColor: pinValue.length === PIN_LENGTH ? '#10B981' : '#9CA3AF',
                },
              ]}
              onPress={handleConfirm}
              activeOpacity={0.85}
              disabled={pinValue.length !== PIN_LENGTH}
            >
              <Text style={styles.modalConfirmBtnText}>Verify & Deliver</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const getStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.58)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 22,
    },
    modalContent: {
      backgroundColor: colors.surface,
      width: '100%',
      maxWidth: 400,
      borderRadius: 26,
      padding: 24,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.25,
      shadowRadius: 14,
      elevation: 12,
    },
    iconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 14,
    },
    modalTitle: {
      fontSize: 19,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 6,
      textAlign: 'center',
    },
    modalMessage: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: 'center',
      lineHeight: 19,
      marginBottom: 16,
    },
    pinContainer: {
      width: '100%',
      backgroundColor: colors.background,
      borderRadius: 18,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 12,
      alignItems: 'center',
    },
    pinHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 12,
    },
    pinLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
    },
    pinBoxesRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 12,
    },
    pinBoxWrap: {
      width: 52,
      height: 58,
      borderRadius: 14,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
      justifyContent: 'center',
      alignItems: 'center',
    },
    pinBoxWrapFocused: {
      borderColor: colors.primary,
      borderWidth: 2,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 3,
    },
    pinBoxWrapFilled: {
      borderColor: '#10B981',
      backgroundColor: 'rgba(16, 185, 129, 0.06)',
    },
    pinBoxInput: {
      width: '100%',
      height: '100%',
      fontSize: 24,
      fontWeight: '900',
      color: colors.text,
      textAlign: 'center',
    },
    errorText: {
      color: '#EF4444',
      fontSize: 11.5,
      fontWeight: '700',
      marginTop: 10,
    },
    earningPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: 'rgba(16, 185, 129, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(16, 185, 129, 0.3)',
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 12,
      marginBottom: 12,
      width: '100%',
    },
    earningPillText: {
      fontSize: 12.5,
      fontWeight: '800',
      color: '#065F46',
      flex: 1,
    },
    codWarningBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: '#FFE4E6',
      borderWidth: 1,
      borderColor: '#FDA4AF',
      padding: 10,
      borderRadius: 12,
      marginBottom: 16,
      width: '100%',
    },
    codWarningText: {
      fontSize: 12.5,
      fontWeight: '800',
      color: '#E11D48',
      flex: 1,
      lineHeight: 16,
    },
    modalButtonsRow: {
      flexDirection: 'row',
      gap: 12,
      width: '100%',
      marginTop: 4,
    },
    modalCancelBtn: {
      flex: 1,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 13,
      borderRadius: 22,
      alignItems: 'center',
    },
    modalCancelBtnText: {
      color: colors.text,
      fontWeight: '700',
      fontSize: 14,
    },
    modalConfirmBtn: {
      flex: 1,
      paddingVertical: 13,
      borderRadius: 22,
      alignItems: 'center',
    },
    modalConfirmBtnText: {
      color: '#FFFFFF',
      fontWeight: '800',
      fontSize: 14,
    },
  });
