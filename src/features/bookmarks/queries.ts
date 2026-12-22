import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useIsFocused } from 'expo-router';
import { Alert } from 'react-native';
import type { Post } from 'scubatalk-sdk';
import { db } from '@/sdk/client';
import { patchPost } from '@/sdk/hooks';
import { errorMessage, queryClient } from '@/sdk/query';
import { guardWrite } from '@/sdk/session';
import { noteEngagement } from '@/features/review/review';
import { sb } from './strings';

/** Your bookmarks, optionally one label. Private, so kept in memory only (not in the persisted cache). */
export function useBookmarks(loggedIn: boolean, label?: string) {
  const enabled = useIsFocused() && loggedIn;
  return useInfiniteQuery({
    queryKey: ['bookmarks', label ?? ''],
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam: page, signal }) => db.account.bookmarks({ page, label, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/** Bookmark or un-bookmark a post. The thread pages are patched in place; the list reloads next time. */
export async function toggleBookmark(post: Pick<Post, 'id' | 'bookmarked'>) {
  if (!guardWrite()) return;
  const on = !post.bookmarked;
  patchPost(post.id, { bookmarked: on });
  try {
    await (on ? db.posts.bookmark(post.id) : db.posts.unbookmark(post.id));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (on) noteEngagement('bookmark');
    void queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
  } catch (e) {
    patchPost(post.id, { bookmarked: !on });
    Alert.alert(sb.failed, errorMessage(e));
  }
}

/** All your bookmark labels (for the filter chips); unused labels drop off on the site. */
export function useBookmarkLabels(loggedIn: boolean) {
  const enabled = useIsFocused() && loggedIn;
  return useQuery({
    queryKey: ['bookmark-labels'],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) => db.account.bookmarkLabels({ signal }),
  });
}

/** One bookmark's note and labels, plus all labels, for the edit sheet. Always fresh: it's what gets saved over. */
export function useBookmarkForm(postId: number | undefined) {
  return useQuery({
    queryKey: ['bookmark-form', postId],
    enabled: !!postId,
    staleTime: 0,
    gcTime: 0,
    queryFn: ({ signal }) => db.posts.bookmarkForm(postId!, { signal }),
  });
}

/** A write: save a bookmark's note and labels (the site replaces both), then reload the lists. */
export async function saveBookmark(postId: number, note: string, labels: string[]) {
  await db.posts.bookmark(postId, { note: note.trim(), labels });
  void queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
  void queryClient.invalidateQueries({ queryKey: ['bookmark-labels'] });
}

/** A write: remove a bookmark from the list. */
export async function removeBookmark(postId: number) {
  await db.posts.unbookmark(postId);
  patchPost(postId, { bookmarked: false });
  void queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
}
