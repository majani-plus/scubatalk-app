import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import Constants from 'expo-constants';
import * as Network from 'expo-network';
import sdkPackage from 'scubatalk-client/package.json';
import { storage } from '@/services/storage';
import { AppState, Platform } from 'react-native';
import { isScubaTalkError } from 'scubatalk-client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // The SDK already retries transient failures with backoff; don't multiply requests.
      retry: false,
      staleTime: 60_000,
      gcTime: 24 * 60 * 60_000,
      networkMode: 'offlineFirst',
      throwOnError: false,
    },
    mutations: { retry: false, networkMode: 'offlineFirst' },
  },
});

// Refetch stale data when the app comes back to the foreground.
AppState.addEventListener('change', (s) => {
  if (Platform.OS !== 'web') focusManager.setFocused(s === 'active');
});

// Pause queries while offline and resume (refetching stale data) on reconnect.
onlineManager.setEventListener((setOnline) => {
  const sub = Network.addNetworkStateListener((s) => setOnline(s.isConnected !== false));
  return () => sub.remove();
});

/** The site's own sentence for an error, or a generic one. */
export const errorMessage = (e: unknown) =>
  isScubaTalkError(e) ? e.message : e instanceof Error ? e.message : 'Something went wrong.';

// ---------------------------------------------------------------- offline cache

/** Only public reading data is kept on disk; DMs, alerts, search and forms stay in memory. */
const PERSISTED = new Set([
  'forums',
  'forum',
  'thread',
  'watched',
  'feed',
  'member',
  'member-about',
  'media',
  'resources',
]);
/** Most the cache may take on disk, in characters (MMKV is read synchronously at launch). */
const MAX_CHARS = 3 * 1024 * 1024;
const KEY = 'query-cache';
/** Bump when a persisted query's data shape changes without a version bump. */
const SHAPE = 1;

/**
 * The persisted cache as JSON, newest queries first, dropping the oldest once it would pass `max`
 * characters. A heavy reader keeps the threads they read last instead of losing the whole cache.
 */
export function fitCache(client: PersistedClient, max: number): string {
  const queries = client.clientState.queries
    .map((q) => ({ at: q.state.dataUpdatedAt, json: JSON.stringify(q) }))
    .sort((a, b) => b.at - a.at);
  const mutations = JSON.stringify(client.clientState.mutations);
  const head = `{"timestamp":${client.timestamp},"buster":${JSON.stringify(client.buster)},"clientState":{"mutations":${mutations},"queries":[`;
  let room = max - head.length - 3;
  const kept: string[] = [];
  for (const q of queries) {
    room -= q.json.length + 1;
    if (room < 0) break;
    kept.push(q.json);
  }
  return `${head}${kept.join(',')}]}}`;
}

export const persistOptions = {
  persister: createSyncStoragePersister({
    key: KEY,
    throttleTime: 3000,
    serialize: (client) => fitCache(client, MAX_CHARS),
    storage: {
      getItem: (k: string) => storage.getString(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
      removeItem: (k: string) => void storage.remove(k),
    },
  }),
  maxAge: 24 * 60 * 60_000,
  // Parsed shapes change with the app or SDK; old caches are dropped.
  buster: `${Constants.expoConfig?.version ?? '0'}-${sdkPackage.version}-${SHAPE}`,
  dehydrateOptions: {
    shouldDehydrateQuery: (q: { queryKey: readonly unknown[]; state: { status: string } }) =>
      q.state.status === 'success' && PERSISTED.has(String(q.queryKey[0])),
  },
};
