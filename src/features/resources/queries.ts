import { type InfiniteData, useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import type { Paged, ResourceSummary, UploadedAttachment } from 'scubatalk-sdk';
import { isSite } from '@/lib/sitePage';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';
import { openSiteFile } from './download';

export type ResourceSource = { kind: 'all' } | { kind: 'author' | 'category'; id: number };

/** Resource pages need a login on ScubaBoard, so guests fetch nothing. All, one author's, or one category. */
export function useResourceList(loggedIn: boolean, src: ResourceSource = { kind: 'all' }) {
  const enabled = useIsFocused() && loggedIn;
  return useInfiniteQuery({
    queryKey: src.kind === 'all' ? ['resources'] : ['resources', src.kind, src.id],
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam: page, signal }) =>
      src.kind === 'author'
        ? db.resources.byAuthor(src.id, { page, signal })
        : src.kind === 'category'
          ? db.resources.category(src.id, { page, signal })
          : db.resources.list({ page, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

export function useResource(id: number, loggedIn: boolean) {
  const enabled = useIsFocused() && id > 0 && loggedIn;
  return useQuery({ queryKey: ['resource', id], queryFn: ({ signal }) => db.resources.get(id, { signal }), enabled });
}

type ListData = InfiniteData<Paged<ResourceSummary>>;

/**
 * Whether you watch a resource. The resource page doesn't say; the library lists do, so this reads any
 * cached list (no request). Undefined when no loaded list has it.
 */
export function cachedResourceWatched(id: number): boolean | undefined {
  for (const [, d] of queryClient.getQueriesData<ListData>({ queryKey: ['resources'] }))
    for (const p of d?.pages ?? []) {
      const r = p.items.find((x) => x.id === id);
      if (r) return r.watched;
    }
  return undefined;
}

/** A write: watch or stop watching. Patches the cached lists so the Watched filter and this screen agree. */
export function useWatchResource(id: number) {
  return useMutation({
    mutationFn: (on: boolean) => (on ? db.resources.watch(id) : db.resources.unwatch(id)),
    onSuccess: (_r, on) =>
      queryClient.setQueriesData<ListData>(
        { queryKey: ['resources'] },
        (d) =>
          d && {
            ...d,
            pages: d.pages.map((p) => ({
              ...p,
              items: p.items.map((x) => (x.id === id ? { ...x, watched: on } : x)),
            })),
          },
      ),
  });
}

/** A write: rate (1–5 stars) and review. The site only takes reviews from members who downloaded it. */
export function useReviewResource(id: number) {
  return useMutation({
    mutationFn: (r: { rating: 1 | 2 | 3 | 4 | 5; message: string }) => db.resources.review(id, r.rating, r.message),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['resource', id] }),
  });
}

/**
 * Runs only on tap: the site counts a download, then an external website opens in the browser, and a
 * file hosted on ScubaBoard downloads through the app and opens in the share sheet.
 */
export function useDownloadResource(id: number) {
  return useMutation({
    mutationFn: async () => {
      const r = await db.resources.download(id);
      if (r.external || !isSite(r.url)) await WebBrowser.openBrowserAsync(r.url);
      else await openSiteFile(r.url);
      return r;
    },
  });
}

/** The resource's updates, newest first. Loaded only when the Updates section is open. */
export function useResourceUpdates(id: number, enabled: boolean) {
  const focused = useIsFocused();
  return useInfiniteQuery({
    queryKey: ['resource-updates', id],
    enabled: focused && enabled && id > 0,
    initialPageParam: 1,
    queryFn: ({ pageParam: page, signal }) => db.resources.updates(id, { page, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/**
 * The post-update form's attachment hashes. Loaded once per visit and never refetched while open: a file
 * uploaded against one hash must be submitted with the same hash. Dropped when the screen closes.
 */
export function useResourceUpdateForm(id: number) {
  return useQuery({
    queryKey: ['resource-update-form', id],
    enabled: id > 0,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => db.resources.updateForm(id, { signal }),
  });
}

/** A write: upload a new version's file to the form's version hash. */
export const uploadVersionFile = (
  form: NonNullable<Awaited<ReturnType<typeof db.resources.updateForm>>['version']>,
  file: Blob,
  name: string,
): Promise<UploadedAttachment> => db.attachments.upload(form, file, name);

/** A write: remove an uploaded version file again. */
export const removeVersionFile = (
  form: NonNullable<Awaited<ReturnType<typeof db.resources.updateForm>>['version']>,
  attachmentId: number,
) => db.attachments.delete(form, attachmentId);

export type ResourceUpdateInput = Parameters<typeof db.resources.postUpdate>[1];

/**
 * A write: post an update and/or release a version (public; notifies everyone watching). Not retried: the SDK
 * verifies it landed, and an unknown outcome is reported as such.
 */
export function usePostResourceUpdate(id: number) {
  return useMutation({
    mutationFn: (u: ResourceUpdateInput) => db.resources.postUpdate(id, u),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['resource', id] });
      void queryClient.invalidateQueries({ queryKey: ['resource-updates', id] });
      void queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
  });
}
