import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import SiteCookies from '../../../modules/site-cookies';
import { onLogin as onPushLogin, onSignOut as onPushSignOut } from '@/features/push/push';
import { clearNotifications } from '@/features/push/unread';
import { db, resetSessionExpired } from '@/sdk/client';
import { queryClient } from '@/sdk/query';
import { storage } from '@/services/storage';

/** Store builds hide sign-up (account-deletion rules); see app.config.ts `extra.signUpLink`. */
export const signUpLinkEnabled = !!Constants.expoConfig?.extra?.signUpLink;

export const TERMS_URL = 'https://scubatalk.app/terms';
export const openForgotPassword = () => router.push({ pathname: '/web', params: { purpose: 'reset' } });
export const openTerms = () => WebBrowser.openBrowserAsync(TERMS_URL);

/** After login: drop guest-era caches so every screen refetches with the session. */
export function afterLogin() {
  storage.set('terms.acceptedAt', Date.now());
  resetSessionExpired();
  void onPushLogin(db.user?.id).catch(() => {});
  queryClient.clear();
}

/**
 * Sign out and erase local data. Logs out on the site when reachable, then always clears the native
 * and WebView cookie stores, the query cache and stored state, so it works offline too.
 */
export async function signOut() {
  // Push unsubscribe needs the session, so it runs before the cookies go. Never throws.
  await onPushSignOut().catch(() => {});
  try {
    await db.auth.logout({ timeout: 8000 });
  } catch {
    // Offline or the site is down: local erase below still ends the session on this device.
  }
  // The local erase must run even if the cookie store fails.
  await SiteCookies.clear([new URL(db.baseUrl).hostname]).catch(() => {});
  await Promise.resolve(db._clearSession()).catch(() => {});
  // With the session gone, nothing can set the icon's number again.
  await clearNotifications();
  queryClient.clear();
  // Cached images can include ones from direct messages.
  await Promise.all([Image.clearDiskCache(), Image.clearMemoryCache()]).catch(() => {});
  // Keep display preferences (appearance, text size) and onboarding; erase everything tied to the account.
  for (const k of storage.getAllKeys()) if (!/^(settings|onboarding)\./.test(k)) storage.remove(k);
  db.emit('session', { type: 'logout' });
}
