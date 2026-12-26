import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Switch,
  Modal,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  Alert,
  ScrollView,
} from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types';
import { useThemeColors, ThemeColors } from '../../theme/colors';
import { API_URL } from '../../config/api';
import { authFetch } from '../../utils/authFetch';
import { requestCameraPermission } from '../../utils/permissions';
import { Icons } from '../../constants/icons';
import {
  VegIcon,
  NonVegIcon,
  PlusIcon,
  GalleryUploadIcon,
  CameraPhotoIcon,
} from '../../components/icons/ShopkeeperIcons';
import CustomAlert from '../../components/CustomAlert';

type ManageMenuNavProp = NativeStackNavigationProp<RootStackParamList, 'ManageMenu'>;

const CATEGORIES = ['Meals', 'Snacks', 'Biryani', 'Pizza', 'Desserts', 'Drinks', 'Vegan'];

export default function ManageMenuScreen() {
  const navigation = useNavigation<ManageMenuNavProp>();
  const colors = useThemeColors();
  const styles = getStyles(colors);

  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState('My Kitchen');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Add / Edit Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Meals');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [isVeg, setIsVeg] = useState(true);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');

  const showAlert = (title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };

  const fetchMenuData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const restRes = await authFetch(`${API_URL}/restaurants/my`);
      if (!restRes.ok) {
        setItems([]);
        return;
      }
      const restData = await restRes.json();
      if (!Array.isArray(restData) || restData.length === 0) {
        setRestaurantId(null);
        setItems([]);
        return;
      }

      const rest = restData[0];
      const rId = rest.id || rest._id;
      setRestaurantId(rId);
      setRestaurantName(rest.name || 'My Kitchen');

      const menuRes = await authFetch(`${API_URL}/menu-items/restaurant/${rId}`);
      if (menuRes.ok) {
        const menuData = await menuRes.json();
        setItems(Array.isArray(menuData) ? menuData : []);
      }
    } catch (e: any) {
      showAlert('Error', e?.message || 'Could not load menu items.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchMenuData();
    }, [])
  );

  const openAddModal = () => {
    if (!restaurantId) {
      showAlert('Store Profile Needed', 'Please save your Restaurant Profile first before adding menu items.');
      return;
    }
    setEditingItem(null);
    setName('');
    setPrice('');
    setCategory('Meals');
    setDescription('');
    setImage('');
    setIsVeg(true);
    setModalVisible(true);
  };

  const openEditModal = (item: any) => {
    setEditingItem(item);
    setName(item.name || '');
    setPrice(item.price !== undefined ? String(item.price) : '');
    setCategory(item.category || 'Meals');
    setDescription(item.description || '');
    setImage(item.image || '');
    setIsVeg(item.isVeg !== false);
    setModalVisible(true);
  };

  const handlePickDishFromGallery = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        includeBase64: true,
        maxWidth: 800,
        maxHeight: 800,
        quality: 0.8,
      });
      if (result.didCancel) return;
      if (result.errorCode) {
        showAlert('Gallery Error', result.errorMessage || 'Could not select dish photo.');
        return;
      }
      const asset = result.assets?.[0];
      const imgData = asset?.base64
        ? `data:${asset.type || 'image/jpeg'};base64,${asset.base64}`
        : asset?.uri || '';
      if (imgData) setImage(imgData);
    } catch (err: any) {
      showAlert('Gallery Error', err?.message || 'Unable to open photo library.');
    }
  };

  const handleTakeDishPhoto = async () => {
    const hasPerm = await requestCameraPermission(
      'QuickBite needs access to your camera so you can take a photo of your dish.'
    );
    if (!hasPerm) return;

    try {
      const result = await launchCamera({
        mediaType: 'photo',
        includeBase64: true,
        maxWidth: 800,
        maxHeight: 800,
        quality: 0.8,
      });
      if (result.didCancel) return;
      if (result.errorCode) {
        showAlert('Camera Error', result.errorMessage || 'Could not launch camera.');
        return;
      }
      const asset = result.assets?.[0];
      const imgData = asset?.base64
        ? `data:${asset.type || 'image/jpeg'};base64,${asset.base64}`
        : asset?.uri || '';
      if (imgData) setImage(imgData);
    } catch (err: any) {
      showAlert('Camera Error', err?.message || 'Unable to open camera.');
    }
  };

  const handleSaveItem = async () => {
    if (!name.trim()) {
      showAlert('Required', 'Please enter a dish name.');
      return;
    }
    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice <= 0) {
      showAlert('Invalid Price', 'Please enter a valid price greater than 0.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        price: numPrice,
        category: category.trim() || 'Meals',
        description: description.trim(),
        image: image.trim() || undefined,
        isVeg,
        restaurant: restaurantId,
      };

      const itemId = editingItem?.id || editingItem?._id;
      const url = editingItem ? `${API_URL}/menu-items/${itemId}` : `${API_URL}/menu-items`;
      const method = editingItem ? 'PUT' : 'POST';

      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        showAlert('Cannot Save Dish', data.message || 'Failed to save menu item.');
        return;
      }

      setModalVisible(false);
      await fetchMenuData();
      showAlert('Saved', editingItem ? 'Dish updated successfully.' : 'New dish added to your menu.');
    } catch (e: any) {
      showAlert('Network Error', e?.message || 'Unable to save dish.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (item: any) => {
    const itemId = item.id || item._id;
    const nextAvail = item.isAvailable === false;

    setItems((prev) =>
      prev.map((it) => ((it.id || it._id) === itemId ? { ...it, isAvailable: nextAvail } : it))
    );

    try {
      const res = await authFetch(`${API_URL}/menu-items/${itemId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAvailable: nextAvail }),
      });
      if (!res.ok) {
        // Revert on failure
        setItems((prev) =>
          prev.map((it) => ((it.id || it._id) === itemId ? { ...it, isAvailable: !nextAvail } : it))
        );
        const err = await res.json().catch(() => ({}));
        showAlert('Update Failed', err.message || 'Could not update availability.');
      }
    } catch (e: any) {
      setItems((prev) =>
        prev.map((it) => ((it.id || it._id) === itemId ? { ...it, isAvailable: !nextAvail } : it))
      );
      showAlert('Network Error', e?.message || 'Could not update availability.');
    }
  };

  const handleDeleteItem = (item: any) => {
    const itemId = item.id || item._id;
    Alert.alert(
      'Delete Dish',
      `Remove "${item.name}" from your menu?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await authFetch(`${API_URL}/menu-items/${itemId}`, { method: 'DELETE' });
              if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                showAlert('Delete Failed', err.message || 'Could not delete dish.');
                return;
              }
              setItems((prev) => prev.filter((it) => (it.id || it._id) !== itemId));
            } catch (e: any) {
              showAlert('Network Error', e?.message || 'Could not delete dish.');
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: any }) => {
    const available = item.isAvailable !== false;
    return (
      <View style={[styles.card, !available && styles.cardOutOfStock]}>
        <View style={styles.cardRow}>
          {item.image ? (
            <Image source={{ uri: item.image }} style={styles.thumb} />
          ) : (
            <View style={[styles.thumb, styles.thumbPlaceholder]}>
              <Text style={styles.thumbPlaceholderText}>{(item.name || 'D').charAt(0).toUpperCase()}</Text>
            </View>
          )}

          <View style={{ flex: 1 }}>
            <View style={styles.titleRow}>
              {item.isVeg !== false ? <VegIcon size={14} /> : <NonVegIcon size={14} />}
              <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
            </View>
            <Text style={styles.itemMeta}>
              ₹{Number(item.price || 0).toFixed(0)} • {item.category || 'Meals'}
            </Text>
            {item.description ? (
              <Text style={styles.itemDesc} numberOfLines={1}>{item.description}</Text>
            ) : null}
          </View>

          <View style={styles.switchCol}>
            <Switch
              value={available}
              onValueChange={() => handleToggleAvailability(item)}
              trackColor={{ false: '#EF4444', true: '#10B981' }}
              thumbColor="#FFFFFF"
            />
            <Text style={[styles.stockLabel, { color: available ? '#10B981' : '#EF4444' }]}>
              {available ? 'In Stock' : 'Out'}
            </Text>
          </View>
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity style={styles.editBtn} onPress={() => openEditModal(item)}>
            <Text style={styles.editBtnText}>Edit Dish</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteItem(item)}>
            <Text style={styles.deleteBtnText}>Remove</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor="#1E1B18" />
      <CustomAlert
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        onClose={() => setAlertVisible(false)}
      />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Image source={Icons.back} style={styles.backIcon} />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Manage Menu</Text>
          <Text style={styles.headerSub} numberOfLines={1}>{restaurantName}</Text>
        </View>

        <TouchableOpacity style={styles.addHeaderBtn} onPress={openAddModal} activeOpacity={0.85}>
          <PlusIcon size={14} color="#1E1B18" />
          <Text style={styles.addHeaderBtnText}>Add Dish</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.body}>
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading kitchen menu...</Text>
          </View>
        ) : !restaurantId ? (
          <View style={styles.centerBox}>
            <Text style={styles.emptyTitle}>No Restaurant Profile Yet</Text>
            <Text style={styles.emptyDesc}>
              Complete and save your Restaurant Profile first so you can add dishes to your menu.
            </Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => navigation.navigate('RestaurantProfile')}
            >
              <Text style={styles.primaryBtnText}>Set Up Restaurant Profile</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(it) => it.id || it._id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => fetchMenuData(true)} colors={[colors.primary]} />
            }
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <Text style={styles.emptyTitle}>Your Menu is Empty</Text>
                <Text style={styles.emptyDesc}>
                  Tap "Add Dish" above to publish your first food item to customers.
                </Text>
              </View>
            }
          />
        )}
      </View>

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{editingItem ? 'Edit Dish' : 'Add New Dish'}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>Dish Name *</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="e.g. Paneer Butter Masala"
                placeholderTextColor={colors.textMuted}
              />

              <Text style={styles.label}>Price (₹) *</Text>
              <TextInput
                style={styles.input}
                value={price}
                onChangeText={(t) => setPrice(t.replace(/[^0-9.]/g, ''))}
                placeholder="e.g. 240"
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
              />

              <Text style={styles.label}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catPill, active && styles.catPillActive]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text style={[styles.catPillText, active && styles.catPillTextActive]}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.vegToggleRow}>
                <Text style={styles.label}>Dietary Type</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity
                    style={[styles.dietBtn, isVeg && styles.dietBtnVegActive]}
                    onPress={() => setIsVeg(true)}
                  >
                    <VegIcon size={14} />
                    <Text style={[styles.dietText, isVeg && { color: '#065F46' }]}>Veg</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.dietBtn, !isVeg && styles.dietBtnNonVegActive]}
                    onPress={() => setIsVeg(false)}
                  >
                    <NonVegIcon size={14} />
                    <Text style={[styles.dietText, !isVeg && { color: '#991B1B' }]}>Non-Veg</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
                value={description}
                onChangeText={setDescription}
                placeholder="Short description of ingredients or portion size"
                placeholderTextColor={colors.textMuted}
                multiline
              />

              <Text style={styles.label}>Dish Photo (Camera or Gallery)</Text>
              {image ? (
                <View style={styles.dishPreviewWrap}>
                  <Image source={{ uri: image }} style={styles.dishPreviewImg} resizeMode="cover" />
                  <TouchableOpacity
                    style={styles.removeImageBtn}
                    onPress={() => setImage('')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.removeImageBtnText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.dishPreviewPlaceholder}>
                  <GalleryUploadIcon size={28} color={colors.textMuted} />
                  <Text style={styles.dishPreviewPlaceholderText}>No dish photo selected</Text>
                </View>
              )}

              <View style={styles.imagePickerRow}>
                <TouchableOpacity
                  style={styles.imagePickerBtn}
                  onPress={handlePickDishFromGallery}
                  activeOpacity={0.8}
                >
                  <GalleryUploadIcon size={16} color="#B45309" />
                  <Text style={styles.imagePickerBtnText}>Phone Gallery</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.imagePickerBtn}
                  onPress={handleTakeDishPhoto}
                  activeOpacity={0.8}
                >
                  <CameraPhotoIcon size={16} color="#B45309" />
                  <Text style={styles.imagePickerBtnText}>Camera</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelModalBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelModalText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveModalBtn} onPress={handleSaveItem} disabled={saving}>
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveModalText}>{editingItem ? 'Save Changes' : 'Add Dish'}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const getStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1E1B18' },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: '#1E1B18',
      gap: 12,
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: '#2D2824',
      justifyContent: 'center',
      alignItems: 'center',
    },
    backIcon: { width: 18, height: 18, resizeMode: 'contain', tintColor: '#FFFFFF' },
    headerTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
    headerSub: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
    addHeaderBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: '#FFC72C',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 16,
    },
    addHeaderBtnText: { fontSize: 12, fontWeight: '800', color: '#1E1B18' },
    body: { flex: 1, backgroundColor: colors.background },
    listContent: { padding: 16, paddingBottom: 40 },
    centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, marginTop: 40 },
    loadingText: { marginTop: 10, color: colors.textMuted, fontSize: 13 },
    emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 6, textAlign: 'center' },
    emptyDesc: { fontSize: 13, color: colors.textMuted, textAlign: 'center', lineHeight: 19, marginBottom: 18 },
    primaryBtn: { backgroundColor: colors.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 20 },
    primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardOutOfStock: { opacity: 0.7 },
    cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    thumb: { width: 64, height: 64, borderRadius: 14 },
    thumbPlaceholder: { backgroundColor: colors.border, justifyContent: 'center', alignItems: 'center' },
    thumbPlaceholderText: { fontSize: 22, fontWeight: '800', color: colors.textMuted },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 },
    itemName: { fontSize: 15, fontWeight: '800', color: colors.text, flex: 1 },
    itemMeta: { fontSize: 13, fontWeight: '700', color: colors.primary, marginBottom: 2 },
    itemDesc: { fontSize: 12, color: colors.textMuted },
    switchCol: { alignItems: 'center' },
    stockLabel: { fontSize: 10, fontWeight: '800', marginTop: 2 },
    cardActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 10,
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    editBtn: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 12,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    editBtnText: { fontSize: 12, fontWeight: '700', color: colors.text },
    deleteBtn: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 12,
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
    },
    deleteBtnText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      justifyContent: 'flex-end',
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      maxHeight: '85%',
    },
    modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 14 },
    label: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 },
    input: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 11,
      fontSize: 14,
      color: colors.text,
      marginBottom: 12,
    },
    catPill: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      marginRight: 8,
      backgroundColor: colors.background,
    },
    catPillActive: { backgroundColor: '#1E1B18', borderColor: '#1E1B18' },
    catPillText: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
    catPillTextActive: { color: '#FFC72C' },
    vegToggleRow: { marginBottom: 12 },
    dietBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    dietBtnVegActive: { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderColor: '#10B981' },
    dietBtnNonVegActive: { backgroundColor: 'rgba(239, 68, 68, 0.14)', borderColor: '#EF4444' },
    dietText: { fontSize: 13, fontWeight: '700', color: colors.text },
    modalFooter: { flexDirection: 'row', gap: 12, marginTop: 12 },
    cancelModalBtn: {
      flex: 1,
      paddingVertical: 13,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    cancelModalText: { fontSize: 14, fontWeight: '700', color: colors.text },
    saveModalBtn: {
      flex: 1,
      paddingVertical: 13,
      borderRadius: 16,
      backgroundColor: colors.primary,
      alignItems: 'center',
    },
    saveModalText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
    dishPreviewWrap: {
      position: 'relative',
      height: 150,
      borderRadius: 14,
      overflow: 'hidden',
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    dishPreviewImg: { width: '100%', height: '100%' },
    removeImageBtn: {
      position: 'absolute',
      top: 8,
      right: 8,
      backgroundColor: 'rgba(0,0,0,0.68)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
    },
    removeImageBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
    dishPreviewPlaceholder: {
      height: 110,
      borderRadius: 14,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.border,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 10,
      gap: 6,
    },
    dishPreviewPlaceholderText: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
    imagePickerRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
    imagePickerBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: 'rgba(255, 199, 44, 0.16)',
      borderWidth: 1,
      borderColor: 'rgba(217, 119, 6, 0.35)',
    },
    imagePickerBtnText: { fontSize: 13, fontWeight: '700', color: '#92400E' },
  });
