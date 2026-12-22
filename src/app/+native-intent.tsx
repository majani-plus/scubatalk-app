import { appPathFor } from '@/lib/siteLinks';
import { isSite } from '@/lib/sitePage';

// Read-only screens that may be opened from scubatalk:// links and push taps. Anything else (compose,
// report, dev screens) is only reachable from inside the app; the web sheet only for ScubaBoard URLs below.
const SAFE =
  /^\/(?:$|(?:thread|forum|member|media|resource|conversation)\/\d+(?:\?(?:post|page)=\d+)?$|(?:search|alerts|me|messages|settings)$)/;

/**
 * Links that open the app from outside. ScubaBoard URLs (links on Android, push taps) become in-app screens,
 * or the page itself in the in-app web view when the app has no screen for it (never sign-up: store builds
 * hide it). Other paths must be a known read-only screen, else the forums home.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  if (/^https?:\/\//.test(path)) {
    const page = appPathFor(path);
    if (page) return page;
    const where = isSite(path) ? new URL(path).pathname : '';
    if (!/^\/community(\/|$)/.test(where) || /\/register(\/|$)/.test(where)) return '/';
    return `/web?purpose=browse&url=${encodeURIComponent(path)}`;
  }
  // scubatalk://thread/5 → /thread/5 (the app scheme has no host); exp+… dev links keep their path.
  const local = `/${path.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/^\/+/, '')}`;
  return SAFE.test(local) ? local : '/';
}
