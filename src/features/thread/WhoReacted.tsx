import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { st as strings } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, BottomSheet, Button, Chip, Text } from '@/ui';
import { reactionById, ReactionIcon } from './ReactionIcon';
import { reactionCounts } from './reactions';
import { sThread } from './strings';

/** Who reacted to a post, filterable by reaction. Tap a member to open their profile. */
export function WhoReacted({ postId, onClose }: { postId: number | null; onClose: () => void }) {
  const t = useTheme();
  const sty = useStyles();
  const { height } = useWindowDimensions();
  // Keep the last post so the list stays put while the sheet slides away.
  const [shown, setShown] = useState(postId);
  const [filter, setFilter] = useState<number>();
  if (postId && postId !== shown) {
    setShown(postId);
    setFilter(undefined);
  }
  const q = useInfiniteQuery({
    queryKey: ['reactions', shown],
    enabled: !!postId,
    initialPageParam: 1,
    queryFn: ({ pageParam: page, signal }) => db.posts.reactions(shown!, { page, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: 60_000,
  });
  // Navigate once the sheet has closed: a push from inside the closing modal is torn down with it.
  const pending = useRef<number | null>(null);
  const entries = q.data?.pages.flatMap((p) => p.items) ?? [];
  // The site's totals per reaction come with the first page.
  const counts = reactionCounts(entries, q.data?.pages[0]?.counts);
  const total = counts.reduce((n, c) => n + c.n, 0);
  // ponytail: the SDK can't ask for one reaction's list, so a filter shows the loaded entries of that type
  // and "Show more" keeps paging the full list; a per-reaction query would fetch just that tab.
  const list = filter ? entries.filter((e) => e.reaction.id === filter) : entries;
  const name = (c: { id: number; title: string }) => c.title || reactionById(c.id)?.title || '';

  return (
    <BottomSheet
      visible={!!postId}
      onClose={onClose}
      onClosed={() => {
        const id = pending.current;
        pending.current = null;
        if (id) router.push({ pathname: '/member/[id]', params: { id } });
      }}
    >
      <Text variant="headline" accessibilityRole="header" style={sty.title}>
        {strings.thread.whoReacted}
      </Text>
      {counts.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={sty.chips}>
          <Chip
            label={strings.thread.allReactions(Math.max(total, entries.length))}
            strong={!filter}
            onPress={() => setFilter(undefined)}
          />
          {counts.map((c) => (
            <Chip
              key={c.id}
              label={String(c.n)}
              accessibilityLabel={`${name(c)}, ${c.n}`}
              leading={<ReactionIcon id={c.id} size={18} />}
              strong={filter === c.id}
              onPress={() => setFilter(c.id)}
            />
          ))}
        </ScrollView>
      )}
      <ScrollView style={{ maxHeight: height * 0.55 }} contentContainerStyle={sty.list}>
        {q.isPending ? (
          <ActivityIndicator style={sty.status} color={t.colors.ink3} />
        ) : q.isError && !q.data ? (
          <View style={sty.status}>
            <Text variant="subhead" color="ink2" align="center">
              {`${strings.thread.whoReactedError}. ${errorMessage(q.error)}`}
            </Text>
          </View>
        ) : !entries.length ? (
          <Text variant="subhead" color="ink2" align="center" style={sty.status}>
            {strings.thread.whoReactedEmpty}
          </Text>
        ) : !list.length ? (
          <Text variant="subhead" color="ink2" align="center" style={sty.status}>
            {q.hasNextPage ? sThread.reactionsFurther : strings.thread.whoReactedEmpty}
          </Text>
        ) : (
          list.map((e) => (
            <Pressable
              key={`${e.user.id}-${e.reaction.id}`}
              accessibilityRole="button"
              accessibilityLabel={`${e.user.name}, ${e.reaction.title}`}
              onPress={() => {
                pending.current = e.user.id;
                onClose();
              }}
              style={({ pressed }) => [sty.row, pressed && sty.pressed]}
            >
              <Avatar name={e.user.name} url={e.user.avatarUrl} size={36} />
              <Text variant="bodyUI" numberOfLines={1} style={sty.flex}>
                {e.user.name}
              </Text>
              <ReactionIcon id={e.reaction.id} size={24} />
            </Pressable>
          ))
        )}
        {q.hasNextPage && (
          <Button
            small
            variant="plain"
            title={strings.thread.loadMoreReactions}
            loading={q.isFetchingNextPage}
            onPress={() => void q.fetchNextPage()}
          />
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  title: { paddingHorizontal: t.space.s, paddingBottom: t.space.s },
  chips: { gap: t.space.s, paddingHorizontal: t.space.xs, paddingBottom: t.space.m },
  list: { paddingBottom: t.space.s },
  status: { padding: t.space.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    minHeight: 52,
    paddingHorizontal: t.space.s,
    borderRadius: 14,
  },
  pressed: { backgroundColor: t.colors.fill },
}));
