import * as Sentry from '@sentry/react-native';
import { DEMO } from '@/features/demo/flag';
import { storage } from './storage';

/** Crash reports are on unless the member turned them off in Settings (applies from the next launch). */
export const CRASH_REPORTS = 'settings.crashReports';
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

/** Strip anything that could identify a member or reveal content. */
// XenForo paths carry ids inside slugs ("/threads/gas-density.672070/"), so any segment with a digit goes.
const scrubUrl = (u?: string) => u?.replace(/[?#].*$/, '').replace(/\/[^/]*\d[^/]*/g, '/:id');

export function initSentry() {
  if (!DSN || DEMO || storage.getBoolean(CRASH_REPORTS) === false) return;
  Sentry.init({
    dsn: DSN,
    environment: __DEV__ ? 'development' : 'production',
    sendDefaultPii: false,
    // Crash reports only: no tracing, replay or profiling (the privacy policy promises no analytics).
    tracesSampleRate: 0,
    enableAutoSessionTracking: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    maxBreadcrumbs: 30,
    beforeBreadcrumb(b) {
      if (b.category === 'console') return null;
      if (b.data?.url) b.data.url = scrubUrl(String(b.data.url));
      if (b.category === 'navigation' && b.data) {
        b.data.from = scrubUrl(b.data.from as string);
        b.data.to = scrubUrl(b.data.to as string);
      }
      if (b.category === 'ui.input' || b.category === 'http' || b.category === 'fetch' || b.category === 'xhr')
        b.message = undefined;
      return b;
    },
    beforeSend(e) {
      delete e.user;
      if (e.request) e.request = { url: scrubUrl(e.request.url) };
      delete e.server_name;
      return e;
    },
  });
}

export { Sentry };
