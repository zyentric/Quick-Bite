import { Alert, Linking, PermissionsAndroid, Platform } from 'react-native';

/**
 * Checks and requests Android runtime CAMERA permission.
 * Offers an "Open Settings" prompt if the user previously selected "Don't ask again".
 */
export async function requestCameraPermission(
  rationaleMessage = 'QuickBite needs access to your camera to take a photo.'
): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  try {
    const alreadyGranted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
    if (alreadyGranted) return true;

    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
      title: 'Camera Permission',
      message: rationaleMessage,
      buttonPositive: 'Allow',
      buttonNegative: 'Cancel',
    });

    if (granted === PermissionsAndroid.RESULTS.GRANTED) {
      return true;
    }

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
      Alert.alert('Permission Required', 'Camera permission is required to take a photo.');
    }
    return false;
  } catch (err) {
    console.warn('Camera permission error:', err);
    return false;
  }
}
