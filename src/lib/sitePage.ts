import { router } from 'expo-router';

/** https on scubaboard.com (any subdomain). */
export const isSite = (u: string) => {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && /(^|\.)scubaboard\.com$/.test(x.hostname);
  } catch {
    return false;
  }
};

/** A ScubaBoard page in the in-app web view (src/app/web.tsx), logged in with the app's session. */
export const openSitePage = (url: string) => router.push({ pathname: '/web', params: { purpose: 'browse', url } });
