// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'vendor/*', 'design/*', 'ios/*', 'android/*', 'src/theme/tokens.ts'] },
  // tsc already resolves imports (including the SDK's "react-native" export condition).
  { rules: { 'import/no-unresolved': 'off' } },
]);
