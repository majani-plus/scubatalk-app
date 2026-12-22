import { useMMKVString } from 'react-native-mmkv';
import { useAppStatus } from '@/features/states/killSwitch';
import { storage } from '@/services/storage';

// Local content filters (store rules: block and keyword filter). Applied wherever member content
// renders: thread rows, posts, conversations. Site-side ignore is synced separately.
const BLOCKED = 'safety.blocked';
const KEYWORDS = 'safety.keywords';
const HIDDEN = 'safety.hiddenPosts';

const parse = <T>(v: string | undefined, d: T): T => {
  try {
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
};

export function useContentFilters() {
  const [blockedRaw] = useMMKVString(BLOCKED, storage);
  const [keywordsRaw] = useMMKVString(KEYWORDS, storage);
  const [hiddenRaw] = useMMKVString(HIDDEN, storage);
  const remote = useAppStatus().data;
  // Members and posts hidden for everyone after a report to us (terms §6), plus this member's own choices.
  const blocked = new Set([...parse<number[]>(blockedRaw, []), ...(remote?.hiddenMembers ?? [])]);
  const keywords = parse<string[]>(keywordsRaw, [])
    .map((k) => k.toLowerCase())
    .filter(Boolean);
  const mine = new Set(parse<number[]>(hiddenRaw, []));
  const hidden = new Set([...mine, ...(remote?.hiddenPosts ?? [])]);
  const matches = (text: string) => {
    if (!keywords.length) return false;
    const lower = text.toLowerCase();
    return keywords.some((k) => lower.includes(k));
  };
  return {
    /** For lists (thread rows, feeds, search, alerts): drop items by blocked members or matching a filtered word. */
    hides: (userId: number | undefined, text: string) => (userId !== undefined && blocked.has(userId)) || matches(text),
    isBlocked: (userId?: number) => userId !== undefined && blocked.has(userId),
    isHidden: (postId: number) => hidden.has(postId),
    /** Hidden by this member ("Hide this post"), which they can undo; not one hidden for everyone. */
    hiddenByYou: (postId: number) => mine.has(postId),
    matchesKeyword: (text: string) => {
      if (!keywords.length) return false;
      const lower = text.toLowerCase();
      return keywords.some((k) => lower.includes(k));
    },
  };
}

const toggle = (key: string, id: number, on: boolean) => {
  const set = new Set(parse<number[]>(storage.getString(key), []));
  if (on) set.add(id);
  else set.delete(id);
  storage.set(key, JSON.stringify([...set]));
};

export const setBlocked = (userId: number, on: boolean) => toggle(BLOCKED, userId, on);

// ---------------------------------------------------------------- blocks ⇄ ScubaBoard ignore list

/** Names of blocked members, for the Blocked list when the site doesn't list them (guests, not synced yet). */
export const BLOCKED_NAMES = 'safety.blockedNames';
export type BlockedName = { name: string; avatarUrl?: string };
/** Blocked ids this account has seen on its site ignore list (per account: the device list is shared). */
const syncedKey = (userId: number) => `safety.blockedSynced.${userId}`;

export const blockedIds = (raw = storage.getString(BLOCKED)) => parse<number[]>(raw, []);
export const blockedNames = (raw = storage.getString(BLOCKED_NAMES)) => parse<Record<string, BlockedName>>(raw, {});

export function rememberBlocked(users: { id: number; name: string; avatarUrl?: string }[]) {
  const names = blockedNames();
  for (const u of users) names[u.id] = { name: u.name, ...(u.avatarUrl && { avatarUrl: u.avatarUrl }) };
  storage.set(BLOCKED_NAMES, JSON.stringify(names));
}

export const syncedIds = (userId: number) => parse<number[]>(storage.getString(syncedKey(userId)), []);
/** Blocks the site refused to ignore (staff, yourself): kept in the app, not offered to the site again. */
const refusedKey = (userId: number) => `safety.blockedRefused.${userId}`;
export const refusedIds = (userId: number) => parse<number[]>(storage.getString(refusedKey(userId)), []);
export const setRefused = (userId: number, id: number) => toggle(refusedKey(userId), id, true);
export const setSynced = (userId: number, id: number, on: boolean) => toggle(syncedKey(userId), id, on);

/** Members ignored on the site are blocked in the app too (any page of the list; never removes anything). */
export function adoptSiteBlocks(userId: number | undefined, users: { id: number; name: string; avatarUrl?: string }[]) {
  if (!users.length) return;
  const local = blockedIds();
  storage.set(BLOCKED, JSON.stringify([...new Set([...local, ...users.map((u) => u.id)])]));
  rememberBlocked(users);
  if (userId) {
    const synced = syncedIds(userId);
    storage.set(syncedKey(userId), JSON.stringify([...new Set([...synced, ...users.map((u) => u.id)])]));
  }
}

/**
 * Two-way sync of the device's blocks with the site's complete ignore list (`site`: every page). Site
 * ignores are added; a block seen on the site before but gone now was undone on the website, so it's
 * dropped; a block the site has never had (made as a guest, or its ignore failed) is to be `push`ed.
 * An empty site list after an earlier sync changes nothing (likely a parse failure).
 */
export function reconcileBlocks(local: number[], synced: number[], site: number[]) {
  // An empty site list after we've synced before is more likely a parsing failure than every ignore
  // undone on the website: change nothing rather than drop the member's blocks.
  if (!site.length && synced.length) return { local: [...new Set(local)], synced: [...synced], push: [] };
  const onSite = new Set(site);
  const was = new Set(synced);
  const keep = local.filter((id) => onSite.has(id) || !was.has(id));
  return {
    local: [...new Set([...keep, ...site])],
    synced: [...onSite],
    push: keep.filter((id) => !onSite.has(id)),
  };
}

/** Apply `reconcileBlocks` to storage; returns the ids still to ignore on the site. */
export function reconcileStored(userId: number, site: number[]): number[] {
  const r = reconcileBlocks(blockedIds(), syncedIds(userId), site);
  storage.set(BLOCKED, JSON.stringify(r.local));
  storage.set(syncedKey(userId), JSON.stringify(r.synced));
  return r.push;
}
export const hidePost = (postId: number) => toggle(HIDDEN, postId, true);
export const unhidePost = (postId: number) => toggle(HIDDEN, postId, false);
export const setKeywords = (words: string[]) => storage.set(KEYWORDS, JSON.stringify(words));
