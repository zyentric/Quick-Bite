import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Modal, Image, StatusBar } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../types';
import { useThemeColors, ThemeColors } from '../../../theme/colors';
import { useUser } from '../../../context/UserContext';
import { API_URL } from '../../../config/api';
import { authFetch } from '../../../utils/authFetch';
import { LockIcon, TrashIcon, CheckCircleIcon } from '../../../components/icons';

const getSavedCardsKey = (uid?: string | null) =>
  uid ? `@quickbite_saved_cards_${uid}` : '@quickbite_saved_cards_guest';
const getSavedUpiKey = (uid?: string | null) =>
  uid ? `@quickbite_saved_upi_${uid}` : '@quickbite_saved_upi_guest';
const getSelectedMethodKey = (uid?: string | null) =>
  uid ? `@quickbite_selected_payment_method_${uid}` : '@quickbite_selected_payment_method_guest';

interface SavedCard {
  id: string;
  brand: string;
  last4: string;
  holderName: string;
  expiry: string;
  isDefault?: boolean;
}

type PaymentMethodsNavigationProp = NativeStackNavigationProp<RootStackParamList, 'PaymentMethods'>;

const PAYMENT_METHODS = [
  { id: '1', title: 'Debit Card', isCard: true },
  { id: '2', title: 'UPI ID', isCard: false },
];

export default function PaymentMethodsScreen() {
  const navigation = useNavigation<PaymentMethodsNavigationProp>();
  const colors = useThemeColors();
  const styles = getStyles(colors);
  const { isAuthenticated, userId, userProfile, refreshUserProfile } = useUser();

  const [selectedId, setSelectedId] = useState<string>('cod');
  const [savedCards, setSavedCards] = useState<SavedCard[]>([]);
  const [upiModalVisible, setUpiModalVisible] = useState(false);
  const [upiId, setUpiId] = useState('');
  const [tempUpiId, setTempUpiId] = useState('');

  useFocusEffect(
    useCallback(() => {
      const loadMethods = async () => {
        try {
          const [cardsRaw, upiRaw, selRaw] = await Promise.all([
            AsyncStorage.getItem(getSavedCardsKey(userId)),
            AsyncStorage.getItem(getSavedUpiKey(userId)),
            AsyncStorage.getItem(getSelectedMethodKey(userId)),
          ]);
          const localCards: SavedCard[] = cardsRaw ? JSON.parse(cardsRaw) : [];
          const profileCards: SavedCard[] = (userProfile as any)?.savedCards || [];
          const mergedCards = profileCards.length > 0 ? profileCards : localCards;
          setSavedCards(Array.isArray(mergedCards) ? mergedCards : []);

          const resolvedUpi = upiRaw || (userProfile as any)?.savedUpiId || '';
          setUpiId(resolvedUpi);

          if (selRaw) {
            setSelectedId(selRaw);
          } else if (mergedCards.length > 0) {
            setSelectedId(mergedCards[0].id);
          }
        } catch {
          // noop
        }
      };
      loadMethods();
    }, [userId, userProfile])
  );

  const handleSelectMethod = async (id: string) => {
    setSelectedId(id);
    await AsyncStorage.setItem(getSelectedMethodKey(userId), id).catch(() => {});
  };

  const handleDeleteCard = async (cardId: string) => {
    const updated = savedCards.filter((c) => c.id !== cardId);
    setSavedCards(updated);
    await AsyncStorage.setItem(getSavedCardsKey(userId), JSON.stringify(updated)).catch(() => {});
    if (selectedId === cardId) {
      const fallbackId = updated[0]?.id || 'cod';
      handleSelectMethod(fallbackId);
    }
    try {
      await authFetch(`${API_URL}/users/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ savedCards: updated }),
      });
      refreshUserProfile();
    } catch {
      // noop
    }
  };

  const trimmedTempUpi = tempUpiId.trim();
  const hasNoSpaces = tempUpiId.length > 0 && !/\s/.test(tempUpiId);
  const hasAtHandle = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(trimmedTempUpi);
  const isUpiValid = hasNoSpaces && hasAtHandle;

  const handleSaveUpi = async () => {
    if (!isUpiValid) return;
    const trimmed = trimmedTempUpi;
    setUpiId(trimmed);
    setUpiModalVisible(false);
    await AsyncStorage.setItem(getSavedUpiKey(userId), trimmed).catch(() => {});
    handleSelectMethod('upi');
    try {
      await authFetch(`${API_URL}/users/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ savedUpiId: trimmed }),
      });
      refreshUserProfile();
    } catch {
      // noop
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primaryBackground} />
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Image source={require('../../../assets/back.png')} style={styles.backIconImg} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Payment Methods</Text>
        <View style={styles.rightPlaceholder} />
      </View>

      <View style={styles.contentContainer}>
        {!isAuthenticated ? (
          <View style={styles.guestContainer}>
            <View style={{ marginBottom: 20 }}>
              <LockIcon size={64} color={colors.primary} />
            </View>
            <Text style={styles.guestText}>Please log in to manage payment methods.</Text>
            <TouchableOpacity style={styles.loginButton} onPress={() => navigation.navigate('Login')}>
              <Text style={styles.loginButtonText}>Log In</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            
            <View style={styles.listContainer}>
              {savedCards.map((card) => {
                const isSelected = selectedId === card.id;
                return (
                  <View key={card.id}>
                    <TouchableOpacity
                      style={styles.paymentRow}
                      activeOpacity={0.7}
                      onPress={() => handleSelectMethod(card.id)}
                    >
                      <View style={styles.iconContainer}>
                        <Image source={require('../../../assets/card.png')} style={styles.paymentIconImg} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.paymentTitle}>
                          {card.brand} •••• {card.last4}
                        </Text>
                        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                          {card.holderName} • Exp {card.expiry}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleDeleteCard(card.id)}
                        style={{ padding: 6, marginRight: 6 }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <TrashIcon size={16} color={colors.textMuted} />
                      </TouchableOpacity>
                      <View style={[styles.radioOutline, isSelected && styles.radioActiveOutline]}>
                        {isSelected && <View style={styles.radioInner} />}
                      </View>
                    </TouchableOpacity>
                    <View style={styles.separator} />
                  </View>
                );
              })}

              {/* UPI ID Row */}
              <TouchableOpacity
                style={styles.paymentRow}
                activeOpacity={0.7}
                onPress={() => {
                  setTempUpiId(upiId);
                  setUpiModalVisible(true);
                }}
              >
                <View style={styles.iconContainer}>
                  <View style={styles.upiBadge}><Text style={styles.upiBadgeText}>UPI</Text></View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.paymentTitle}>{upiId || 'UPI ID'}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                    {upiId ? 'Tap to edit saved UPI ID' : 'Tap to link Google Pay / PhonePe / Paytm'}
                  </Text>
                </View>
                <View style={[styles.radioOutline, selectedId === 'upi' && styles.radioActiveOutline]}>
                  {selectedId === 'upi' && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>
              <View style={styles.separator} />

              {/* Cash on Delivery Row */}
              <TouchableOpacity
                style={styles.paymentRow}
                activeOpacity={0.7}
                onPress={() => handleSelectMethod('cod')}
              >
                <View style={styles.iconContainer}>
                  <Image source={require('../../../assets/card.png')} style={styles.paymentIconImg} />
                </View>
                <Text style={styles.paymentTitle}>Cash on Delivery</Text>
                <View style={[styles.radioOutline, selectedId === 'cod' && styles.radioActiveOutline]}>
                  {selectedId === 'cod' && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>
            </View>

            <View style={styles.addButtonContainer}>
              <TouchableOpacity 
                style={styles.addCardBtn} 
                onPress={() => navigation.navigate('AddCard')}
              >
                <Text style={styles.addCardBtnText}>Add UPI ID or debit card</Text>
              </TouchableOpacity>
            </View>

          </ScrollView>
        )}
      </View>

      {/* UPI Input Modal */}
      <Modal visible={upiModalVisible} transparent={true} animationType="fade" onRequestClose={() => setUpiModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Enter UPI ID</Text>
            <TextInput
              style={styles.upiInput}
              placeholder="e.g. username@okaxis"
              value={tempUpiId}
              onChangeText={setTempUpiId}
              autoCapitalize="none"
              autoCorrect={false}
              placeholderTextColor="#999"
            />

            {/* Live UPI Validation Checks */}
            <View style={{ marginBottom: 14, gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: hasNoSpaces ? '#10B981' : colors.textMuted }}>
                  {hasNoSpaces ? '✓' : '•'} No spaces
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: hasAtHandle ? '#10B981' : colors.textMuted }}>
                  {hasAtHandle ? '✓' : '•'} Valid format (name@bankhandle)
                </Text>
              </View>
              {isUpiValid && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 10,
                    marginTop: 2,
                  }}
                >
                  <CheckCircleIcon size={15} color="#10B981" />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#10B981' }}>
                    Looks good! Valid UPI ID format
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setUpiModalVisible(false)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalSaveBtn, !isUpiValid && { opacity: 0.5 }]} 
                onPress={handleSaveUpi}
                disabled={!isUpiValid}
              >
                <Text style={styles.modalSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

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
  listContainer: {
    marginBottom: 40,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 20,
  },
  iconContainer: {
    width: 40,
    alignItems: 'flex-start',
  },
  paymentIcon: {
    fontSize: 24,
    color: colors.primary,
  },
  paymentTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: colors.text,
  },
  radioOutline: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E0E0E0', 
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioActiveOutline: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.primary,
  },
  separator: {
    height: 1,
    backgroundColor: '#F0F0F0', // Very light grey line
    width: '100%',
  },
  addButtonContainer: {
    alignItems: 'center',
  },
  addCardBtn: {
    backgroundColor: colors.inputBackground, // Light orange tinted background
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 20,
  },
  addCardBtnText: {
    color: colors.primary,
    fontWeight: 'bold',
    fontSize: 14,
  },
  backIconImg: {
    width: 20,
    height: 20,
    resizeMode: 'contain',
    tintColor: colors.primary,
  },
  paymentIconImg: {
    width: 24,
    height: 24,
    resizeMode: 'contain',
    tintColor: colors.text,
  },
  upiBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  upiBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 25,
    width: '80%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 15,
    textAlign: 'center',
  },
  upiInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    color: colors.text,
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    marginRight: 10,
  },
  modalCancelText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalSaveBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 10,
    marginLeft: 10,
  },
  modalSaveText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  guestContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginTop: -50,
  },
  guestIcon: {
    fontSize: 80,
    marginBottom: 20,
    opacity: 0.8,
  },
  guestText: {
    fontSize: 18,
    color: colors.primary,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 30,
  },
  loginButton: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 40,
    borderRadius: 25,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  }
});
