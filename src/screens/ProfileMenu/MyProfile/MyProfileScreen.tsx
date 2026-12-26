import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Image, StatusBar, PermissionsAndroid, Platform, Alert, Linking } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../types';
import { useThemeColors, ThemeColors } from '../../../theme/colors';
import { useUser } from '../../../context/UserContext';
import { API_URL } from '../../../config/api';
import { authFetch } from '../../../utils/authFetch';
import { LockIcon, CameraIcon, CalendarIcon } from '../../../components/icons';
import Icons from '../../../constants/icons';
import CustomLoader from '../../../components/CustomLoader';
import CustomAlert from '../../../components/CustomAlert';
import DobCalendarModal from '../../../components/common/DobCalendarModal';

type MyProfileNavigationProp = NativeStackNavigationProp<RootStackParamList, 'MyProfile'>;

const getInitials = (name: string) => {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function MyProfileScreen() {
  const navigation = useNavigation<MyProfileNavigationProp>();
  const colors = useThemeColors();
  const styles = getStyles(colors);
  const { userId, userProfile, refreshUserProfile, isAuthenticated } = useUser();

  const extractPhone10 = (raw?: string) => {
    const digits = (raw || '').replace(/\D/g, '');
    return digits.length > 10 ? digits.slice(-10) : digits;
  };

  const [fullName, setFullName] = useState(userProfile?.name || '');
  const [email, setEmail] = useState(userProfile?.email || '');
  const [profilePicture, setProfilePicture] = useState(userProfile?.profilePicture || '');
  const [dob, setDob] = useState(userProfile?.dob || '');
  const [phone, setPhone] = useState(extractPhone10(userProfile?.phone));

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.name || '');
      setEmail(userProfile.email || '');
      setProfilePicture(userProfile.profilePicture || '');
      setDob(userProfile.dob || '');
      setPhone(extractPhone10(userProfile.phone));
    }
  }, [userProfile]);

  const [calendarModalVisible, setCalendarModalVisible] = useState(false);

  const openDobCalendar = () => {
    setCalendarModalVisible(true);
  };
  
  const [loading, setLoading] = useState(false);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  
  const [imageModalVisible, setImageModalVisible] = useState(false);
  const [tempImageUrl, setTempImageUrl] = useState('');

  const showAlert = (title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };



  const handleUpdate = async () => {
    if (!userId) return;
    if (!fullName.trim()) {
      showAlert('Required', 'Full Name is required');
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch(`${API_URL}/users/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: fullName,
          profilePicture: profilePicture,
          phone: phone,
          dob: dob,
        })
      });
      if (res.ok) {
        // Success
        await refreshUserProfile();
        navigation.goBack();
      } else {
        const errData = await res.json();
        showAlert('Error', errData.message || 'Failed to update profile');
      }
    } catch (e: any) {
      showAlert('Network Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const openImageModal = () => {
    Alert.alert(
      'Update Profile Photo',
      'Choose how you want to set your profile photo',
      [
        { text: 'Camera', onPress: handleTakePhoto },
        { text: 'Phone Gallery', onPress: handlePickFromGallery },
        ...(profilePicture
          ? [{ text: 'Remove Photo', style: 'destructive' as const, onPress: () => setProfilePicture('') }]
          : []),
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

  const handlePickFromGallery = async () => {
    setImageModalVisible(false);
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        includeBase64: true,
        maxWidth: 600,
        maxHeight: 600,
        quality: 0.7,
      });
      if (result.didCancel) return;
      if (result.errorCode) {
        showAlert('Gallery Error', result.errorMessage || 'Could not open photo library.');
        return;
      }
      const asset = result.assets?.[0];
      const imgData = asset?.base64
        ? `data:${asset.type || 'image/jpeg'};base64,${asset.base64}`
        : asset?.uri || '';
      if (imgData) setProfilePicture(imgData);
    } catch (err: any) {
      showAlert('Gallery Error', err?.message || 'Unable to select photo.');
    }
  };

  const handleTakePhoto = async () => {
    setImageModalVisible(false);
    try {
      if (Platform.OS === 'android') {
        const alreadyGranted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
        if (!alreadyGranted) {
          const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
            title: 'Camera Permission',
            message: 'QuickBite needs access to your camera so you can take a profile photo.',
            buttonPositive: 'Allow',
            buttonNegative: 'Cancel',
          });
          if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
            if (granted === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
              Alert.alert(
                'Camera Permission Blocked',
                'Please enable Camera permission in App Settings to take a photo.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Open Settings', onPress: () => Linking.openSettings() },
                ]
              );
            } else {
              showAlert('Permission Required', 'Camera permission is required to take a profile photo.');
            }
            return;
          }
        }
      }
      const result = await launchCamera({
        mediaType: 'photo',
        cameraType: 'front',
        includeBase64: true,
        maxWidth: 600,
        maxHeight: 600,
        quality: 0.7,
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
      if (imgData) setProfilePicture(imgData);
    } catch (err: any) {
      showAlert('Camera Error', err?.message || 'Unable to open camera.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primaryBackground} />
      <CustomLoader visible={loading} message="Processing..." />
      <CustomAlert 
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        onClose={() => setAlertVisible(false)}
      />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Image source={Icons.back} style={{ width: 20, height: 20, tintColor: '#FFFFFF', resizeMode: 'contain' }} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Profile</Text>
        <View style={styles.rightPlaceholder} />
      </View>

      <View style={styles.contentContainer}>
        {!isAuthenticated ? (
          <View style={styles.guestContainer}>
            <View style={{ marginBottom: 20 }}>
              <LockIcon size={64} color={colors.primary} />
            </View>
            <Text style={styles.guestText}>Please log in to view and edit your profile.</Text>
            <TouchableOpacity style={styles.loginButton} onPress={() => navigation.navigate('Login')}>
              <Text style={styles.loginButtonText}>Log In</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            
            <View style={styles.avatarContainer}>
              {profilePicture ? (
                <Image 
                  source={{ uri: profilePicture }} 
                  style={styles.avatarImage} 
                />
              ) : (
                <View style={[styles.avatarImage, styles.avatarInitialsContainer]}>
                  <Text style={styles.avatarInitialsText}>
                    {getInitials(fullName || 'User')}
                  </Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.cameraIconContainer}
                onPress={openImageModal}
                activeOpacity={0.8}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <CameraIcon size={17} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Full Name</Text>
              <TextInput 
                style={styles.textInput}
                value={fullName}
                onChangeText={setFullName}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Date of Birth</Text>
              <TouchableOpacity
                style={[styles.textInput, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 54 }]}
                onPress={openDobCalendar}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 16, fontWeight: '500', color: dob ? colors.text : colors.textMuted }}>
                  {dob || 'Select Date of Birth'}
                </Text>
                <CalendarIcon size={18} color={colors.primary} />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput 
                style={[styles.textInput, styles.disabledInput]}
                value={email}
                editable={false}
                selectTextOnFocus={false}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Phone Number</Text>
              <TextInput 
                style={styles.textInput}
                value={phone}
                onChangeText={(text) => setPhone(text.replace(/[^0-9]/g, '').slice(0, 10))}
                keyboardType="number-pad"
                maxLength={10}
              />
            </View>

            <View style={styles.buttonContainer}>
              <TouchableOpacity style={styles.updateBtn} onPress={handleUpdate}>
                <Text style={styles.updateBtnText}>Update Profile</Text>
              </TouchableOpacity>
            </View>

          </ScrollView>
        )}
      </View>

      {/* DOB Calendar Picker Modal */}
      <DobCalendarModal
        visible={calendarModalVisible}
        initialDob={dob}
        onClose={() => setCalendarModalVisible(false)}
        onConfirm={(val) => setDob(val)}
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
    paddingTop: 40,
  },
  scrollContent: {
    paddingHorizontal: 25,
    paddingBottom: 80, // Padding for bottom tab bar
  },
  avatarContainer: {
    alignSelf: 'center',
    marginBottom: 40,
    position: 'relative',
  },
  avatarImage: {
    width: 120,
    height: 120,
    borderRadius: 25,
  },
  cameraIconContainer: {
    position: 'absolute',
    bottom: -6,
    right: -6,
    backgroundColor: colors.primary,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2.5,
    borderColor: colors.background,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 5,
  },
  cameraIcon: {
    fontSize: 14,
    color: '#fff',
  },
  formGroup: {
    marginBottom: 25,
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 10,
  },
  textInput: {
    backgroundColor: colors.inputBackground, // Light yellow/grey
    borderRadius: 15,
    paddingHorizontal: 15,
    height: 50,
    fontSize: 14,
    color: colors.inputText,
    fontWeight: '500',
  },
  buttonContainer: {
    alignItems: 'center',
    marginTop: 20,
  },
  updateBtn: {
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
  updateBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  avatarInitialsContainer: {
    backgroundColor: colors.inputBackground,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.8,
    borderColor: colors.primary,
  },
  avatarInitialsText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: colors.primary,
  },
  disabledInput: {
    opacity: 0.65,
    backgroundColor: '#eaeaea',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    width: '85%',
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalInput: {
    width: '100%',
    height: 45,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#333',
    marginBottom: 20,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  modalBtnCancel: {
    flex: 1,
    backgroundColor: colors.inputBackground,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 8,
    alignItems: 'center',
  },
  modalBtnCancelText: {
    color: colors.primary,
    fontWeight: 'bold',
  },
  modalBtnConfirm: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: 20,
    marginLeft: 8,
    alignItems: 'center',
  },
  modalBtnConfirmText: {
    color: '#fff',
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
