import { appPathFor } from '@/lib/siteLinks';

// Read-only screens that may be opened from outside the app (scubatalk:// links, push taps).
// Anything else (compose, report, web sheet, dev screens) is only reachable from inside the app.
const SAFE =
  /^\/(?:$|(?:thread|forum|member|media|resource|conversation)\/\d+(?:\?(?:post|page)=\d+)?$|(?:search|alerts|me|messages|settings)$)/;

/**
 * Links that open the app from outside. ScubaBoard URLs (Android push taps) become in-app screens;
 * other paths must be a known read-only screen, else the forums home.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  if (/^https?:\/\//.test(path)) return appPathFor(path) ?? '/';
  // scubatalk://thread/5 → /thread/5 (the app scheme has no host); exp+… dev links keep their path.
  const local = `/${path.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/^\/+/, '')}`;
  return SAFE.test(local) ? local : '/';
}
