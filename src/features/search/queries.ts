import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import type { SearchPage } from 'scubatalk-client';
import { db } from '@/sdk/client';
import type { SearchOrder } from './filters';

/** Narrowing for a search: the site's own fields (all optional). */
export type SearchOptions = {
  order: SearchOrder;
  titleOnly?: boolean;
  /** Posted by this member (username). */
  member?: string;
  forumId?: number;
  /** With `forumId`: false leaves sub-forums out (the site includes them by default). */
  childForums?: boolean;
  threadId?: number;
  /** YYYY-MM-DD. */
  newerThan?: string;
  prefixIds?: number[];
  minReplies?: number;
  /** Content type from `search.form().types`. */
  type?: string;
};

/** The SDK's query options for these filters; empty ones are left out so the cache key stays stable. */
export const searchQueryOptions = (o: SearchOptions) => ({
  order: o.order,
  ...(o.titleOnly && { titleOnly: true }),
  ...(o.member?.trim() && { users: [o.member.trim()] }),
  ...(o.forumId && { forumIds: [o.forumId], ...(o.childForums === false && { childForums: false }) }),
  ...(o.threadId && { threadId: o.threadId }),
  ...(o.newerThan && { newerThan: o.newerThan }),
  ...(o.prefixIds?.length && { prefixIds: o.prefixIds }),
  ...(!!o.minReplies && { minReplies: o.minReplies }),
  ...(o.type && { type: o.type }),
});

/** The search form's prefixes, forums, orders and types. Loaded when the Filters sheet opens; changes rarely. */
export function useSearchForm(enabled: boolean) {
  return useQuery({
    queryKey: ['search-form'],
    enabled,
    staleTime: 24 * 60 * 60_000,
    queryFn: ({ signal }) => db.search.form({ signal }),
  });
}

/**
 * Results for submitted keywords (or just a member). Page 1 POSTs a new search; later pages read the
 * same search by URL. Never stale: the site rate-limits searches, so coming back to the tab must not
 * search again.
 */
export function useSearch(keywords: string, opts: SearchOptions) {
  const o = searchQueryOptions(opts);
  const enabled = useIsFocused() && (!!keywords || !!o.users);
  return useInfiniteQuery({
    queryKey: ['search', keywords, o],
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    initialPageParam: null as { url: string; page: number } | null,
    queryFn: ({ pageParam, signal }): Promise<SearchPage> =>
      pageParam
        ? db.search.page(pageParam.url, pageParam.page, { signal })
        : db.search.query(keywords, { ...o, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? { url: last.url, page: last.page + 1 } : undefined),
  });
}

/** Member names starting with the submitted text (the site's autocomplete; 2+ characters). */
export function useMemberSearch(prefix: string) {
  const enabled = useIsFocused() && prefix.trim().length >= 2;
  return useQuery({
    queryKey: ['member-search', prefix],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) => db.members.find(prefix, { signal }),
  });
}
