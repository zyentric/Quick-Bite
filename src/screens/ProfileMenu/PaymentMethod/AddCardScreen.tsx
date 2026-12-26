import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Image, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../types';
import { useThemeColors, ThemeColors } from '../../../theme/colors';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CreditCardIcon } from '../../../components/icons';
import { useUser } from '../../../context/UserContext';
import { API_URL } from '../../../config/api';
import { authFetch } from '../../../utils/authFetch';
import CustomAlert from '../../../components/CustomAlert';

const getSavedCardsKey = (uid?: string | null) =>
  uid ? `@quickbite_saved_cards_${uid}` : '@quickbite_saved_cards_guest';

const detectCardBrand = (digits: string): string => {
  if (digits.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  return 'Debit Card';
};

const formatCardNumber = (val: string): string => {
  const digits = val.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
};

const formatExpiry = (val: string): string => {
  const digits = val.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
};

type AddCardNavigationProp = NativeStackNavigationProp<RootStackParamList, 'AddCard'>;

export default function AddCardScreen() {
  const navigation = useNavigation<AddCardNavigationProp>();
  const colors = useThemeColors();
  const styles = getStyles(colors);
  const { userId, userProfile, refreshUserProfile } = useUser();

  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [saving, setSaving] = useState(false);
  const [alertState, setAlertState] = useState({ visible: false, title: '', message: '' });

  const digitsOnly = cardNumber.replace(/\D/g, '');
  const cardBrand = detectCardBrand(digitsOnly);

  const handleSave = async () => {
    if (!cardHolder.trim()) {
      setAlertState({ visible: true, title: 'Required', message: 'Please enter the cardholder name.' });
      return;
    }
    if (digitsOnly.length < 12) {
      setAlertState({ visible: true, title: 'Invalid Card Number', message: 'Please enter a valid 12–16 digit card number.' });
      return;
    }
    const expMatch = expiry.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!expMatch) {
      setAlertState({ visible: true, title: 'Invalid Expiry', message: 'Please enter a valid expiry date in MM/YY format.' });
      return;
    }
    if (cvv.replace(/\D/g, '').length < 3) {
      setAlertState({ visible: true, title: 'Invalid CVV', message: 'Please enter a valid 3 or 4 digit CVV.' });
      return;
    }

    setSaving(true);
    try {
      const newCard = {
        id: `card_${Date.now()}`,
        brand: cardBrand,
        last4: digitsOnly.slice(-4),
        holderName: cardHolder.trim(),
        expiry,
        isDefault: true,
      };

      const storageKey = getSavedCardsKey(userId);
      const rawExisting = await AsyncStorage.getItem(storageKey);
      const localExisting = rawExisting ? JSON.parse(rawExisting) : [];
      const profileExisting = (userProfile as any)?.savedCards || [];
      const existing = localExisting.length > 0 ? localExisting : profileExisting;
      const updatedCards = [
        newCard,
        ...(Array.isArray(existing) ? existing.map((c: any) => ({ ...c, isDefault: false })) : []),
      ];

      await AsyncStorage.setItem(storageKey, JSON.stringify(updatedCards));

      try {
        await authFetch(`${API_URL}/users/profile`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ savedCards: updatedCards }),
        });
        refreshUserProfile();
      } catch {
        // Local storage already persisted
      }

      navigation.goBack();
    } catch (e: any) {
      setAlertState({ visible: true, title: 'Error', message: e?.message || 'Could not save card.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primaryBackground} />
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton} 
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          onPress={() => navigation.goBack()}
        >
          <Image source={require('../../../assets/back.png')} style={{ width: 20, height: 20, resizeMode: 'contain', tintColor: colors.primary }} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Card</Text>
        <View style={styles.rightPlaceholder} />
      </View>

      <View style={styles.contentContainer}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          
          {/* Mock Credit Card Graphic */}
          <View style={styles.cardGraphic}>
            {/* Top-left Orange Triangle Decoration */}
            <View style={styles.cardTriangleTopLeft} />
            {/* Top-right Light Yellow Triangle Decoration */}
            <View style={styles.cardTriangleTopRight} />

            <View style={styles.cardTopRow}>
              <View style={styles.cardChipPlaceholder} />
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>{cardBrand}</Text>
            </View>

            <Text style={styles.cardGraphicNumber}>{cardNumber || '•••• •••• •••• ••••'}</Text>

            <View style={styles.cardGraphicFooter}>
              <View>
                <Text style={styles.cardGraphicLabel}>Card Holder Name</Text>
                <Text style={styles.cardGraphicValue}>{cardHolder || 'Name'}</Text>
              </View>
              <View>
                <Text style={styles.cardGraphicLabel}>Expiry Date</Text>
                <Text style={styles.cardGraphicValue}>{expiry || 'MM/YY'}</Text>
              </View>
              <CreditCardIcon size={24} color="#FFFFFF" />
            </View>
          </View>

          {/* Form */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Card holder name</Text>
            <TextInput 
              style={styles.textInput}
              placeholder="e.g. Aarav Sharma"
              placeholderTextColor="#999"
              value={cardHolder}
              onChangeText={setCardHolder}
              autoCapitalize="words"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Card Number</Text>
            <TextInput 
              style={styles.textInput}
              placeholder="0000 0000 0000 0000"
              placeholderTextColor="#999"
              value={cardNumber}
              onChangeText={(t) => setCardNumber(formatCardNumber(t))}
              keyboardType="number-pad"
              maxLength={19}
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.formGroup, styles.halfWidth, { paddingRight: 10 }]}>
              <Text style={styles.label}>Expiry Date</Text>
              <TextInput 
                style={styles.textInput}
                placeholder="MM/YY"
                placeholderTextColor="#999"
                value={expiry}
                onChangeText={(t) => setExpiry(formatExpiry(t))}
                keyboardType="number-pad"
                maxLength={5}
              />
            </View>
            <View style={[styles.formGroup, styles.halfWidth, { paddingLeft: 10 }]}>
              <Text style={styles.label}>CVV</Text>
              <TextInput 
                style={styles.textInput}
                placeholder="•••"
                placeholderTextColor="#999"
                value={cvv}
                onChangeText={(t) => setCvv(t.replace(/\D/g, '').slice(0, 4))}
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
              />
            </View>
          </View>

          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
              <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Card'}</Text>
            </TouchableOpacity>
          </View>

        </ScrollView>
      </View>

      <CustomAlert
        visible={alertState.visible}
        title={alertState.title}
        message={alertState.message}
        onClose={() => setAlertState({ visible: false, title: '', message: '' })}
      />
    </SafeAreaView>
  );
}

const getStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.primaryBackground,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 30,
  },
  backButton: {
    padding: 10,
  },
  backButtonText: {
    fontSize: 24,
    color: colors.primary,
    fontWeight: 'bold',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  rightPlaceholder: {
    width: 40, 
  },
  contentContainer: {
    flex: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    overflow: 'hidden',
    paddingTop: 30,
  },
  scrollContent: {
    paddingHorizontal: 25,
    paddingBottom: 80, 
  },
  cardGraphic: {
    backgroundColor: '#F3C556', // Base yellow of the card
    borderRadius: 15,
    padding: 20,
    height: 180,
    marginBottom: 40,
    justifyContent: 'flex-end',
    overflow: 'hidden', // To clip the triangles
    position: 'relative',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardTriangleTopLeft: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 0,
    height: 0,
    borderTopWidth: 100,
    borderTopColor: colors.primary, // Orange triangle
    borderRightWidth: 150,
    borderRightColor: 'transparent',
  },
  cardTriangleTopRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 0,
    height: 0,
    borderTopWidth: 50,
    borderTopColor: '#FEE085', // Lighter yellow triangle
    borderLeftWidth: 100,
    borderLeftColor: 'transparent',
  },
  cardTopRow: {
    position: 'absolute',
    top: 20,
    right: 20,
  },
  cardChipPlaceholder: {
    width: 40,
    height: 25,
    borderWidth: 2,
    borderColor: '#333',
    borderRadius: 5,
  },
  cardGraphicNumber: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    letterSpacing: 2,
    marginBottom: 15,
  },
  cardGraphicFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  cardGraphicLabel: {
    fontSize: 8,
    color: '#555',
    marginBottom: 2,
    fontWeight: '600',
  },
  cardGraphicValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#333',
  },
  cardGraphicIcon: {
    fontSize: 24,
  },
  formGroup: {
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfWidth: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 10,
  },
  textInput: {
    backgroundColor: colors.inputBackground, 
    borderRadius: 15,
    paddingHorizontal: 15,
    height: 50,
    fontSize: 14,
    color: colors.inputText,
    fontWeight: '500',
  },
  buttonContainer: {
    alignItems: 'center',
    marginTop: 30,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 25,
    paddingVertical: 15,
    paddingHorizontal: 40,
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  }
});
