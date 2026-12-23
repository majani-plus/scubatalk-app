import { Platform, Settings } from 'react-native';

/**
 * A launch argument's value as on/off. NSUserDefaults hands `-scubatalkDemo 0` over as the string "0", which is
 * truthy: only 1 / true / yes turn demo mode on.
 */
export const flagOn = (v: unknown) =>
  v === true || v === 1 || (typeof v === 'string' && /^(1|true|yes)$/i.test(v.trim()));

function launchedWith(name: string) {
  try {
    return flagOn(Settings.get(name));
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
export const DEMO = __DEV__ && Platform.OS === 'ios' && launchedWith('scubatalkDemo');
/** Demo mode as a member who supports ScubaBoard (`-scubatalkDemoSupporter 1` too). */
export const DEMO_SUPPORTER = DEMO && launchedWith('scubatalkDemoSupporter');
/** Demo mode with made-up ads in the site's slots (`-scubatalkDemoAds 1` too). Store screenshots leave them out. */
export const DEMO_ADS = DEMO && launchedWith('scubatalkDemoAds');
