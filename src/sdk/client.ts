import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { ScubaTalk } from 'scubatalk-client';

const version = Constants.expoConfig?.version ?? '0';

/** Identifies the app to ScubaBoard (and Cloudflare) honestly. The WebView sheets use the same string. */
export const USER_AGENT = `ScubaTalk/${version} (${Platform.OS}; +https://scubatalk.app)`;

/**
 * The one SDK client. Platform cookie mode: the session lives in the native cookie store, shared
 * with the WebView sheets. Dev builds pace requests at 1s, since they run against the live site.
 */
export const db = new ScubaTalk({
  cookieMode: 'platform',
  userAgent: USER_AGENT,
  minIntervalMs: __DEV__ ? 1000 : 300,
  // The site dropped the session mid-use: ask once, keep the reader's place and draft.
  onSessionExpired: () => {
    if (!expiredShown) {
      expiredShown = true;
      router.push('/session-expired');
    }
    return false;
  },
});

let expiredShown = false;
/** Allow the session-expired sheet again (after a new login). */
export const resetSessionExpired = () => {
  expiredShown = false;
};
