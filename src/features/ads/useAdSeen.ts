import { useIsFocused } from 'expo-router';
import { type ComponentRef, type RefObject, useEffect } from 'react';
import { AppState, useWindowDimensions, type View } from 'react-native';
import type { Ad } from 'scubatalk-sdk';
import { DEMO } from '@/features/demo/flag';
import { db } from '@/sdk/client';

/** Counted already. Each page load brings new ad objects, so an ad counts once per page load, as on the website. */
const counted = new WeakSet<Ad>();
const clicked = new WeakSet<Ad>();
/** Development builds don't change advertisers' statistics. */
const COUNTS = !__DEV__ || DEMO;

/** Tells ScubaBoard someone opened an ad, for the ads it counts. `path`: the ScubaBoard page the ad was on. */
export function noteAdClick(ad: Ad, path: string) {
  if (!COUNTS || !ad.countsClicks || !ad.id || clicked.has(ad)) return;
  clicked.add(ad);
  db.ads.trackClick(ad, `${db.baseUrl}${path}`, { priority: 'low' }).catch(() => {});
}
const CHECK_MS = 500;
/** Checks in a row with at least half the ad on screen before it counts as seen. */
const CHECKS = 2;

/** Tells ScubaBoard when an ad has really been on screen, for the ads it counts. */
export function useAdSeen(ad: Ad, view: RefObject<ComponentRef<typeof View> | null>, loaded: boolean) {
  const focused = useIsFocused();
  const { height } = useWindowDimensions();
  const wanted = loaded && focused && ad.countsViews && !!ad.id && COUNTS;
  useEffect(() => {
    if (!wanted || counted.has(ad)) return;
    let seen = 0;
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active') return void (seen = 0);
      view.current?.measureInWindow((_x, y, _w, h) => {
        const shown = Math.min(y + h, height) - Math.max(y, 0);
        seen = h > 0 && shown >= h / 2 ? seen + 1 : 0;
        if (seen < CHECKS || counted.has(ad)) return;
        counted.add(ad);
        clearInterval(timer);
        // Never retried or reported: a lost count matters less than a double one.
        db.ads.trackView(ad, { priority: 'low' }).catch(() => {});
      });
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, [wanted, ad, view, height]);
}
