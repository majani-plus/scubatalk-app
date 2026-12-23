import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Ad } from 'scubatalk-sdk';
import { isSite } from '@/lib/sitePage';
import { db } from '@/sdk/client';
import { useSession } from '@/sdk/session';
import { storage } from '@/services/storage';
import { isTall, sellsUpgrade } from './placement';

const DAY = 86_400_000;
/** Away this long, coming back to the app is a new visit. */
const NEW_VISIT = 30 * 60_000;
/** On screen this long before it counts as the day's one showing. */
const SEEN_MS = 2000;
const K = { found: 'event.found', closed: 'event.closed', shownAt: 'event.shownAt' } as const;

/** What ScubaBoard's home page last had for this member (0: guest). */
type Found = { user: number; at: number; ad: Ad | null };

/**
 * ScubaBoard's own event banner, such as its Invasion trips. Only its home page has one, sometimes twice: the one it
 * counts views of comes first.
 */
export function pickEvent(ads: readonly Ad[]): Ad | undefined {
  const own = ads.filter((a) => isSite(a.url) && !isTall(a) && !sellsUpgrade(a));
  return own.find((a) => a.countsViews) ?? own[0];
}

/** At most one visit a day, never again once closed (until the banner changes), and not from a week-old page. */
export function eventDue(o: { found?: Found; user: number; closed?: string; shownAt?: number }, now: number) {
  const { found, user, closed, shownAt } = o;
  if (!found?.ad || found.user !== user || now - found.at > 7 * DAY || found.ad.imageUrl === closed) return;
  if (shownAt !== undefined && new Date(shownAt).toDateString() === new Date(now).toDateString()) return;
  return found.ad;
}

const readFound = (): Found | undefined => {
  const json = storage.getString(K.found);
  return json ? (JSON.parse(json) as Found) : undefined;
};
const readDue = (user: number) =>
  eventDue(
    { found: readFound(), user, closed: storage.getString(K.closed), shownAt: storage.getNumber(K.shownAt) },
    Date.now(),
  );

/**
 * The event for the top of the Feed on this visit. It's decided when a visit starts, from the home page as last read, so
 * the card never pushes the list down while someone reads. The home page is read once a day for the next visit.
 */
export function useEvent(): { event?: Ad; close: () => void } {
  const { user, loggedIn } = useSession();
  const id = loggedIn ? (user?.id ?? 0) : 0;
  const focused = useIsFocused();
  const [visit, setVisit] = useState(() => ({ id, ad: readDue(id) }));
  const q = useQuery({
    queryKey: ['home-ads', id],
    enabled: focused,
    staleTime: DAY,
    queryFn: async ({ signal }) => {
      const found: Found = {
        user: id,
        at: Date.now(),
        ad: pickEvent(await db.ads.home({ signal, priority: 'low' })) ?? null,
      };
      storage.set(K.found, JSON.stringify(found));
      return found;
    },
    initialData: () => {
      const found = readFound();
      return found?.user === id ? found : undefined;
    },
    initialDataUpdatedAt: () => readFound()?.at,
  });
  useEffect(() => {
    let left = Date.now();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') left = Date.now();
      else if (s === 'active' && Date.now() - left >= NEW_VISIT) setVisit({ id, ad: readDue(id) });
    });
    return () => sub.remove();
  }, [id]);
  // Gone from the home page (the event is over, or the member turned ads off): gone here too.
  const event = visit.id === id && q.data?.ad?.imageUrl === visit.ad?.imageUrl ? visit.ad : undefined;
  const showing = focused && !!event;
  useEffect(() => {
    if (!showing) return;
    const timer = setTimeout(() => storage.set(K.shownAt, Date.now()), SEEN_MS);
    return () => clearTimeout(timer);
  }, [showing]);
  return {
    event,
    close: () => {
      if (event) storage.set(K.closed, event.imageUrl);
      setVisit({ id, ad: undefined });
    },
  };
}
