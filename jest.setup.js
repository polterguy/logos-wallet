/* global jest */
require('react-native-gesture-handler/jestSetup');

jest.mock('react-native-reanimated', () => require('./src/test/mocks/reanimated'));
jest.mock('@gorhom/bottom-sheet', () => require('./src/test/mocks/bottom-sheet'));
jest.mock('expo-sqlite', () => require('./src/test/mocks/sqlite'));
jest.mock('react-native-keychain', () => require('./src/test/mocks/keychain'));
jest.mock('expo-file-system', () => require('./src/test/mocks/file-system'));
jest.mock('msw', () => require('./src/test/mocks/msw'));
jest.mock('@minalranjit/react-native-liquidglass', () => require('./src/test/mocks/glass'));
jest.mock('@/shared/ui/blocks/charts', () => require('./src/test/mocks/charts'));
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { addEventListener: jest.fn(() => jest.fn()) },
}));
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_STRONG: 3 },
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  getEnrolledLevelAsync: jest.fn(async () => 3),
  supportedAuthenticationTypesAsync: jest.fn(async () => [2]),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));
jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(async () => true),
  getStringAsync: jest.fn(async () => ''),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));
jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-hinge', () => ({ useHinge: () => null, getHinge: () => null, isAvailable: () => false }));
jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
}));
jest.mock('react-native-quick-crypto', () => {
  const { scrypt } = jest.requireActual('node:crypto');
  return {
    scrypt: (password, salt, length, options, done) =>
      scrypt(new Uint8Array(password), new Uint8Array(salt), length, options, done),
  };
});
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    dismissTo: jest.fn(),
    canGoBack: () => true,
  };
  return {
    router,
    useRouter: () => router,
    useFocusEffect: (f) => useEffect(() => f(), [f]),
    useIsFocused: () => true,
    useLocalSearchParams: () => ({}),
  };
});
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
