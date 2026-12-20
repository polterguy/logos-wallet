const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');

const FEATURES = [
  'onboarding',
  'economies',
  'wallet',
  'governance',
  'exchange',
  'ledger',
  'elder',
  'operator',
  'settings',
];
const inner = { group: ['@/features/*/*'], message: 'Import a feature only through its index.ts' };
const glass = {
  group: ['@minalranjit/react-native-liquidglass'],
  message: 'Use <Glass> from @/shared/ui/glass',
};
const keychain = {
  group: ['react-native-keychain', 'expo-secure-store'],
  message: 'Only src/shared/keys reads private keys or secrets',
};
const rule = (...patterns) => ({ 'no-restricted-imports': ['error', { patterns }] });

module.exports = defineConfig([
  ...[expo].flat(),
  prettier,
  { ignores: ['node_modules', 'ios', 'android', 'docs', 'dist', '.expo', 'coverage'] },
  // A promise nobody awaits finishes whenever it likes: expo-file-system's write() raced the read that followed it.
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { projectService: true } },
    rules: { '@typescript-eslint/no-floating-promises': 'error' },
  },
  { files: ['src/**/*.{ts,tsx}'], rules: rule(inner, glass, keychain) },
  ...FEATURES.map((f) => ({
    files: [`src/features/${f}/**/*.{ts,tsx}`],
    rules: rule(glass, keychain, {
      group: FEATURES.filter((o) => o !== f).flatMap((o) => [`@/features/${o}`, `@/features/${o}/**`]),
      message: 'A feature never imports another feature; combine them in a route file',
    }),
  })),
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: rule(glass, keychain, { group: ['@/features/**'], message: 'shared never imports a feature' }),
  },
  {
    files: ['src/shared/ui/glass.tsx'],
    rules: rule(keychain, { group: ['@/features/**'], message: 'shared never imports a feature' }),
  },
  {
    files: ['src/shared/keys/**/*.{ts,tsx}'],
    rules: rule(glass, { group: ['@/features/**'], message: 'shared never imports a feature' }),
  },
  {
    files: ['src/core/*.ts'],
    rules: rule({ regex: '^(?!@noble/|\\./)', message: 'src/core imports only @noble/*' }),
  },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/consistent-type-definitions': 'off',
      '@typescript-eslint/array-type': 'off',
    },
  },
]);
