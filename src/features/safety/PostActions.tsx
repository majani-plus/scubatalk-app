import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Share } from 'react-native';
import type { Post } from 'scubatalk-client';
import { toggleBookmark } from '@/features/bookmarks/queries';
import { sb } from '@/features/bookmarks/strings';
import { db } from '@/sdk/client';
import { patchThread } from '@/sdk/hooks';
import { errorMessage, queryClient } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { ActionSheet, type IconName, type SheetAction } from '@/ui';
import { blockMember } from '@/features/profile/queries';
import { hidePost, useContentFilters } from './filters';
import { st } from '@/strings';
import { ss } from './strings';

type Props = {
  post: Post | null;
  threadId: number;
  onClose: () => void;
  /** Offers "Quote part of this post" (you can reply here). */
  onQuotePart?: (post: Post) => void;
};

/** Action sheet for a post: edit, delete, bookmark, mark solution, share, copy link, report, block the author, hide the post. */
export function PostActions({ post, threadId, onClose, onQuotePart }: Props) {
  const filters = useContentFilters();
  const { loggedIn } = useSession();
  // Keep the last post so the sheet's content stays put while it slides away.
  const [shown, setShown] = useState(post);
  if (post && post !== shown) setShown(post);
  if (!shown) return null;
  const p = shown;
  const url = `${db.baseUrl}/threads/${threadId}/post-${p.id}`;
  const blocked = filters.isBlocked(p.author.id);
  const items: SheetAction[] = [
    ...(onQuotePart ? [{ icon: 'quote' as IconName, label: st.thread.quotePart, run: () => onQuotePart(p) }] : []),
    ...(p.canEdit
      ? [
          {
            icon: 'edit' as IconName,
            label: ss.edit,
            run: () => {
              if (guardWrite())
                router.push({ pathname: '/compose', params: { mode: 'edit', id: p.id, thread: threadId } });
            },
          },
        ]
      : []),
    ...(p.canDelete
      ? [
          {
            icon: 'close' as IconName,
            label: ss.delete,
            destructive: true,
            run: () => {
              if (!guardWrite()) return;
              Alert.alert(ss.deleteTitle, ss.deleteText, [
                { text: ss.cancel, style: 'cancel' },
                { text: ss.delete, style: 'destructive', onPress: () => void deletePost(p.id, threadId) },
              ]);
            },
          },
        ]
      : []),
    ...(loggedIn
      ? [
          {
            icon: 'bookmark' as IconName,
            label: p.bookmarked ? sb.removeBookmark : sb.bookmark,
            run: () => toggleBookmark(p),
          },
        ]
      : []),
    ...(p.canMarkSolution
      ? [
          {
            icon: 'solution' as IconName,
            label: p.isSolution ? ss.unmarkSolution : ss.markSolution,
            run: async () => {
              if (!guardWrite()) return;
              try {
                await db.posts.toggleSolution(p.id);
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                // One solution per thread: marking this post unmarks any other. Patched in place, since a
                // refetch reloads every loaded page (the thread prefix catches up on the next load).
                const on = !p.isSolution;
                patchThread(threadId, (pg) => ({
                  ...pg,
                  items: pg.items.map((x) =>
                    x.id === p.id ? { ...x, isSolution: on } : on && x.isSolution ? { ...x, isSolution: false } : x,
                  ),
                }));
              } catch (e) {
                Alert.alert(ss.solutionFailed, errorMessage(e));
              }
            },
          },
        ]
      : []),
    { icon: 'share', label: ss.share, run: () => void Share.share({ url, message: url }) },
    {
      icon: 'link',
      label: ss.copyLink,
      run: async () => {
        await Clipboard.setStringAsync(url);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      },
    },
    {
      icon: 'report',
      label: ss.report,
      destructive: true,
      run: () => router.push({ pathname: '/report', params: { post: p.id } }),
    },
    {
      icon: 'block',
      label: blocked ? ss.unblock(p.author.name) : ss.block(p.author.name),
      destructive: !blocked,
      run: () => {
        // Mirrored on the site when logged in; the local block works regardless.
        void blockMember(p.author, !blocked).catch((e) => !blocked || Alert.alert(ss.unblockFailed, errorMessage(e)));
      },
    },
    { icon: 'preview', label: ss.hide, run: () => hidePost(p.id) },
  ];
  // ActionSheet runs the chosen action once the sheet is gone.
  return <ActionSheet visible={!!post} actions={items} cancel={ss.cancel} onClose={onClose} />;
}

/** Soft-deletes a post (the site keeps it for moderators). Drops it from the loaded pages, no refetch. */
async function deletePost(postId: number, threadId: number) {
  try {
    await db.posts.delete(postId);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    patchThread(threadId, (pg) => ({ ...pg, items: pg.items.filter((x) => x.id !== postId) }));
    void queryClient.invalidateQueries({ queryKey: ['forum'] });
  } catch (e) {
    Alert.alert(ss.deleteFailed, errorMessage(e));
  }
}
