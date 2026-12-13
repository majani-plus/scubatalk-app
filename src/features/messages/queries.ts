import { useInfiniteQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { db } from '@/sdk/client';
import { markReadInCache } from '@/sdk/hooks';
import { queryClient } from '@/sdk/query';

export type MessageFilter = 'all' | 'unread' | 'starred';

/** Direct-message list for one filter, paged as the list scrolls. Only while focused and logged in. */
export function useConversations(filter: MessageFilter, loggedIn: boolean) {
  const enabled = useIsFocused() && loggedIn;
  return useInfiniteQuery({
    queryKey: ['conversations', filter],
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      db.messages.list({ page: pageParam, unread: filter === 'unread', starred: filter === 'starred', signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: 30_000,
  });
}

/**
 * One conversation, oldest page first (the site's order), loading later pages as the reader scrolls.
 * ponytail: opens at page 1; long conversations want "open at latest", which needs an SDK option.
 */
export function useConversation(id: number, loggedIn: boolean) {
  const enabled = useIsFocused() && loggedIn && id > 0;
  return useInfiniteQuery({
    queryKey: ['conversation', id],
    enabled,
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const page = await db.messages.get(id, { page: pageParam, signal });
      // Opening a conversation reads it on the site; mirror that in the cached lists.
      markReadInCache(id, ['conversations']);
      return page;
    },
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: 30_000,
  });
}

/** A conversation's reply form (for photos), loaded on the first photo and kept until a send uses it. */
export const dmReplyFormKey = (id: number) => ['dmReplyForm', id];
export const loadDmReplyForm = (id: number) =>
  queryClient.fetchQuery({
    queryKey: dmReplyFormKey(id),
    queryFn: ({ signal }) => db.messages.replyForm(id, { signal }),
    staleTime: 10 * 60_000,
  });

/** Reply in a conversation (HTML). Refreshes the conversation and the list either way: a failed or unknown send may still have landed. */
export async function sendMessage(id: number, html: string, attachmentHash?: string) {
  try {
    await db.messages.reply(id, html, { attachmentHash });
  } finally {
    void queryClient.invalidateQueries({ queryKey: ['conversation', id] });
    void queryClient.invalidateQueries({ queryKey: ['conversations'] });
  }
}
