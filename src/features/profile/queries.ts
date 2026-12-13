import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { useMMKVString } from 'react-native-mmkv';
import { isScubaTalkError, type MemberListItem, type SearchPage } from 'scubatalk-client';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';
import {
  adoptSiteBlocks,
  BLOCKED_NAMES,
  blockedIds,
  blockedNames,
  reconcileStored,
  refusedIds,
  rememberBlocked,
  setBlocked,
  setRefused,
  setSynced,
} from '@/features/safety/filters';
import { BLOCKED_KEY } from '@/features/settings/keywords';
import { canWrite } from '@/sdk/session';
import { storage } from '@/services/storage';

export function useMember(id: number) {
  const enabled = useIsFocused() && id > 0;
  return useQuery({ queryKey: ['member', id], queryFn: ({ signal }) => db.members.get(id, { signal }), enabled });
}

/** About-tab fields (dive classification, years certified, …). Members only. */
export function useMemberAbout(id: number, loggedIn: boolean) {
  const enabled = useIsFocused() && id > 0 && loggedIn;
  return useQuery({
    queryKey: ['member-about', id],
    queryFn: ({ signal }) => db.members.about(id, { signal }),
    enabled,
  });
}

/**
 * Whether you follow this member. The member page doesn't say, so this reads your Following list.
 * ponytail: first page only; someone further down shows "Follow", and tapping it is harmless (follow is
 * a no-op when already following). Page through, or get the state from the SDK, if that matters.
 */
export function useIsFollowing(id: number, enabled: boolean) {
  const on = useIsFocused() && enabled && id > 0;
  const q = useQuery({
    queryKey: ['following'],
    queryFn: ({ signal }) => db.account.following({ signal }),
    enabled: on,
    staleTime: 5 * 60_000,
  });
  return q.data ? q.data.items.some((m) => m.id === id) : undefined;
}

export function useFollowMutation(id: number) {
  return useMutation({
    mutationFn: (follow: boolean) => (follow ? db.members.follow(id) : db.members.unfollow(id)),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['following'] });
      // Their followers list and your following list.
      void queryClient.invalidateQueries({ queryKey: ['member-follows'] });
    },
  });
}

/**
 * A member's public posts and threads (the site's member search). Later pages read the same search by URL.
 * Never stale: the site rate-limits searches.
 */
export function useMemberContent(id: number, threadsOnly: boolean) {
  const enabled = useIsFocused() && id > 0;
  return useInfiniteQuery({
    queryKey: ['member-content', id, threadsOnly],
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    initialPageParam: null as { url: string; page: number } | null,
    queryFn: ({ pageParam, signal }): Promise<SearchPage> =>
      pageParam
        ? db.search.page(pageParam.url, pageParam.page, { signal })
        : db.search.byMember(id, { threadsOnly, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? { url: last.url, page: last.page + 1 } : undefined),
  });
}

/** A member's followers or the members they follow, paged. Keyed apart from `['following']` (your own list). */
export function useFollowList(id: number, kind: 'followers' | 'following') {
  const enabled = useIsFocused() && id > 0;
  return useInfiniteQuery({
    queryKey: ['member-follows', kind, id],
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam: page, signal }) => db.members[kind](id, { page, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/** When a block last changed here: an ignore list fetched before it is too old to reconcile against. */
let blockChangedAt = 0;

/**
 * Block hides a member's content in the app and, when logged in, ignores them on ScubaBoard too.
 * Blocking applies locally even if the site call fails (it's the one the store rules require; the next
 * sync retries the ignore). Unblocking asks the site first, so a failure leaves them blocked everywhere
 * rather than re-blocked by the next sync.
 */
export async function blockMember(who: { id: number; name: string; avatarUrl?: string }, on: boolean) {
  blockChangedAt = Date.now();
  const me = db.user?.id;
  const site = db.loggedIn && canWrite().ok;
  if (on) {
    setBlocked(who.id, true);
    rememberBlocked([who]);
  }
  try {
    if (site) {
      await (on ? db.members.ignore(who.id) : db.members.unignore(who.id));
      if (me) setSynced(me, who.id, on);
    }
    if (!on) setBlocked(who.id, false);
  } finally {
    blockChangedAt = Date.now();
    if (site) void queryClient.invalidateQueries({ queryKey: ['ignored'] });
  }
}

let syncing = false;
/** Reconcile with the complete site list, then ignore on the site whatever is only blocked here (one at a time). */
async function syncBlocks(site: number[]) {
  const me = db.user?.id;
  if (syncing || !me || !canWrite().ok) return;
  syncing = true;
  let pushed = false;
  try {
    const refused = new Set(refusedIds(me));
    for (const id of reconcileStored(me, site).filter((x) => !refused.has(x))) {
      try {
        await db.members.ignore(id);
        setSynced(me, id, true);
        pushed = true;
      } catch (e) {
        // Refused outright (can't ignore staff): don't ask again. Anything else is tried on the next sync.
        if (isScubaTalkError(e) && ['FORBIDDEN', 'VALIDATION', 'NOT_FOUND'].includes(e.code)) setRefused(me, id);
      }
    }
  } finally {
    syncing = false;
    if (pushed) void queryClient.invalidateQueries({ queryKey: ['ignored'] });
  }
}

/**
 * Blocked members (Settings → Blocked members): the device's blocks, which take in the site's ignore list
 * as its pages load, and sync both ways once every page is in. `ids` is the one list the count and the
 * screen show; `site` carries the site's rows (with their blurbs) by id.
 */
export function useBlockedMembers(loggedIn: boolean) {
  const enabled = useIsFocused() && loggedIn;
  const [raw] = useMMKVString(BLOCKED_KEY, storage);
  const [namesRaw] = useMMKVString(BLOCKED_NAMES, storage);
  const q = useInfiniteQuery({
    queryKey: ['ignored'],
    enabled,
    initialPageParam: 1,
    queryFn: async ({ pageParam: page, signal }) => {
      const r = await db.account.ignored({ page, signal });
      adoptSiteBlocks(db.user?.id, r.items);
      return r;
    },
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
  const complete = q.isSuccess && !q.hasNextPage && !q.isFetching && q.dataUpdatedAt > blockChangedAt;
  const siteIds = complete ? q.data.pages.flatMap((p) => p.items.map((m) => m.id)) : undefined;
  const siteKey = siteIds?.join(',');
  useEffect(() => {
    if (siteKey !== undefined) void syncBlocks(siteKey ? siteKey.split(',').map(Number) : []);
  }, [siteKey]);
  const site = new Map((q.data?.pages ?? []).flatMap((p) => p.items).map((m) => [m.id, m]));
  const names = blockedNames(namesRaw);
  const ids = blockedIds(raw);
  return {
    query: q,
    ids,
    member: (id: number): MemberListItem | undefined =>
      site.get(id) ?? (names[id] && { id, url: `${db.baseUrl}/members/${id}/`, ...names[id] }),
  };
}
