import { Platform, Settings } from 'react-native';

/**
 * A launch argument's value as on/off. NSUserDefaults hands `-scubatalkDemo 0` over as the string "0", which is
 * truthy: only 1 / true / yes turn demo mode on.
 */
export const flagOn = (v: unknown) =>
  v === true || v === 1 || (typeof v === 'string' && /^(1|true|yes)$/i.test(v.trim()));

function launchedForDemo() {
  try {
    return flagOn(Settings.get('scubatalkDemo'));
  } catch {
    return false; // Jest has no SettingsManager native module
  }
}

/**
 * Demo mode: made-up members and posts from this folder, served offline through the SDK's mock site, for
 * store and website screenshots. Dev builds on iOS only, launched with `-scubatalkDemo 1` (Maestro
 * `launchApp: { arguments: { scubatalkDemo: 1 } }`, or `xcrun simctl launch booted app.scubatalk -scubatalkDemo 1`).
 * Release builds never read it, and their bundles leave the demo content out (see `src/sdk/client.ts`).
 * Declared last: it runs at load, so everything it calls must already be defined.
 */
export const DEMO = __DEV__ && Platform.OS === 'ios' && launchedForDemo();
