import { Platform, Settings } from 'react-native';

/**
 * Demo mode: made-up members and posts from this folder, served offline through the SDK's mock site, for
 * store and website screenshots. Dev builds on iOS only, launched with `-scubatalkDemo 1` (Maestro
 * `launchApp: { arguments: { scubatalkDemo: 1 } }`, or `xcrun simctl launch booted app.scubatalk -scubatalkDemo 1`).
 * Release builds never read it, and their bundles leave the demo content out (see `src/sdk/client.ts`).
 */
export const DEMO = __DEV__ && Platform.OS === 'ios' && launchedForDemo();

function launchedForDemo() {
  try {
    return !!Settings.get('scubatalkDemo');
  } catch {
    return false; // Jest has no SettingsManager native module
  }
}
