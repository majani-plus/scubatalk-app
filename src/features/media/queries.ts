import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import type { MediaItem } from 'scubatalk-client';
import { db } from '@/sdk/client';

export type MediaSource = { kind: 'all' | 'albums' } | { kind: 'member' | 'album' | 'category'; id: number };

const loadMedia = (src: MediaSource, o: { page: number; signal: AbortSignal }) => {
  switch (src.kind) {
    case 'albums':
      return db.media.albums(o);
    case 'member':
      return db.media.byMember(src.id, o);
    case 'album':
      return db.media.album(src.id, o);
    case 'category':
      return db.media.category(src.id, o);
    default:
      return db.media.list(o);
  }
};

/** A page of the gallery, newest first: everything, albums, one member's uploads, an album or a category. */
export function useMediaList(src: MediaSource) {
  const enabled = useIsFocused();
  return useInfiniteQuery({
    queryKey: ['media-list', src.kind, 'id' in src ? src.id : 0],
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam: page, signal }) => loadMedia(src, { page, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

export function useMediaItem(id: number) {
  const enabled = useIsFocused() && id > 0;
  return useQuery({ queryKey: ['media', id], queryFn: ({ signal }) => db.media.get(id, { signal }), enabled });
}

/**
 * A write: runs only when a person taps the reaction chip. Toggles off the reaction you gave,
 * or adds a Like.
 */
export function useToggleMediaReaction(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (current: number | undefined) => db.media.react(id, current ?? 1),
    onSuccess: (r) =>
      qc.setQueryData<MediaItem>(['media', id], (m) => m && { ...m, myReactionId: r.reactionId ?? undefined }),
  });
}

/** A write: your own item's title and description. Patches the open item; lists refetch when next shown. */
export function useEditMedia(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: { title: string; description?: string }) => db.media.edit(id, patch),
    onSuccess: (_r, patch) => {
      qc.setQueryData<MediaItem>(['media', id], (m) => m && { ...m, title: patch.title });
      void qc.invalidateQueries({ queryKey: ['media', id] });
      void qc.invalidateQueries({ queryKey: ['media-list'] });
    },
  });
}

/** A write: deletes your own item (soft delete; the site keeps it for moderators). */
export function useDeleteMedia(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => db.media.delete(id),
    // The viewer is still open here: removing ['media', id] would refetch the deleted item. It ages out.
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['media-list'] });
      void qc.invalidateQueries({ queryKey: ['feed', 'media'] });
    },
  });
}
