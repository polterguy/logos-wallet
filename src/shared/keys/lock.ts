import * as LocalAuthentication from 'expo-local-authentication';

/** The key can only be kept safely behind a passcode, so onboarding stops without one. */
export const hasPasscode = async () =>
  (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;

/** The app lock: Face ID or a fingerprint, with the passcode as a fallback. */
export async function unlock(): Promise<boolean> {
  if (!(await hasPasscode())) return true;
  const r = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Open Logos Wallet',
    cancelLabel: 'Cancel',
    disableDeviceFallback: false,
  });
  return r.success;
}

/** What this phone calls its unlock, for buttons and switches. */
export async function biometricName(): Promise<string> {
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  const T = LocalAuthentication.AuthenticationType;
  if (types.includes(T.FACIAL_RECOGNITION)) return process.env.EXPO_OS === 'ios' ? 'Face ID' : 'face unlock';
  if (types.includes(T.FINGERPRINT)) return process.env.EXPO_OS === 'ios' ? 'Touch ID' : 'your fingerprint';
  return 'your passcode';
}
