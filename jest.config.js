/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFiles: ['./jest.setup.js'],
  setupFilesAfterEnv: ['./src/test/after-env.ts'],
  transform: { ...require('jest-expo/jest-preset').transform, '\\.mjs$': 'babel-jest' },
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testPathIgnorePatterns: ['/node_modules/', '/ios/', '/android/', '/docs/', '/.maestro/'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|nativewind|react-native-css-interop|@rn-primitives/.*|@gorhom/.*|@shopify/.*|victory-native|@minalranjit/.*|lucide-react-native|msw|@mswjs/.*|until-async|rettime|@open-draft/.*|lossless-json|@noble/.*|d3-.*|internmap|uuid))',
  ],
};
