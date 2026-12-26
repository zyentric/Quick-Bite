import { NativeModules, Platform } from 'react-native';

interface NativeBiometricModule {
  isAvailable(): Promise<{ available: boolean; biometryType: string }>;
  authenticate(title: string, subtitle: string): Promise<boolean>;
}

const NativeBiometric: NativeBiometricModule | undefined = NativeModules.NativeBiometric;

export async function isBiometricAvailable(): Promise<{ available: boolean; biometryType: string }> {
  if (Platform.OS !== 'android' || !NativeBiometric) {
    return { available: false, biometryType: 'none' };
  }
  try {
    return await NativeBiometric.isAvailable();
  } catch {
    return { available: false, biometryType: 'none' };
  }
}

export async function authenticateWithBiometrics(
  title = 'QuickBite Biometric Sign In',
  subtitle = 'Verify your fingerprint or face to continue'
): Promise<{ success: boolean; cancelled?: boolean; error?: string }> {
  if (Platform.OS !== 'android' || !NativeBiometric) {
    return {
      success: false,
      error: 'Native biometric module is not available on this build. Please rebuild the app.',
    };
  }

  try {
    const ok = await NativeBiometric.authenticate(title, subtitle);
    return { success: Boolean(ok) };
  } catch (err: any) {
    const cancelled = err?.code === 'USER_CANCELED';
    return {
      success: false,
      cancelled,
      error: err?.message || 'Biometric authentication failed.',
    };
  }
}
