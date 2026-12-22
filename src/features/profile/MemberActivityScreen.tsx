import { openResult } from '@/features/content/links';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import type { SearchResult } from 'scubatalk-sdk';
import { ago, idParam } from '@/lib/format';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { errorMessage } from '@/sdk/query';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Button, Chip, EmptyState, PostCount, ScreenHeader, Skeleton, Text } from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';
import { useMember, useMemberContent } from './queries';
import { sp } from './strings';

/** A member's public posts and threads, newest first, like search results. */
export function MemberActivityScreen() {
  const t = useTheme();
  const st = useStyles();
  const id = idParam(useLocalSearchParams<{ id: string }>().id);
  const [threadsOnly, setThreadsOnly] = useState(false);
  const name = useMember(id).data?.name ?? '';
  const q = useMemberContent(id, threadsOnly);
  const pull = usePullRefresh(q.refetch, ['member-content', id, threadsOnly]);
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={st.screen}>
      <ScreenHeader />
      <FlashList
        // Header content (banners, chips, states) changes height after rows load: keep the top in view.
        maintainVisibleContentPosition={{ disabled: true }}
        data={rows}
        keyExtractor={(r, i) => `${r.url}#${i}`}
        contentContainerStyle={{ paddingHorizontal: t.space.l, paddingBottom: 160 }}
        // Results never go stale on their own (searches are rate-limited), so pulling is the way to refresh.
        refreshControl={
          <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
        }
        onEndReached={() => {
          if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={st.head}>
            <Text variant="title1" accessibilityRole="header">
              {sp.activityTitle(name)}
            </Text>
            <View style={st.chips}>
              <Chip label={sp.all} strong={!threadsOnly} onPress={() => setThreadsOnly(false)} />
              <Chip label={sp.threads} strong={threadsOnly} onPress={() => setThreadsOnly(true)} />
            </View>
            {q.isPending && <RowsSkeleton />}
            {q.isError && !q.data && (
              <EmptyState
                icon="error"
                title={sp.activityError}
                text={errorMessage(q.error)}
                action={s.common.retry}
                onAction={() => void q.refetch()}
              />
            )}
            {q.isSuccess && rows.length === 0 && (
              <EmptyState icon="forum" title={sp.activityEmpty} text={sp.activityEmptyText} />
            )}
          </View>
        }
        renderItem={({ item, index }) => <ContentRow r={item} first={index === 0} last={index === rows.length - 1} />}
        ListFooterComponent={
          q.hasNextPage ? (
            <View style={st.more}>
              <Button
                small
                variant="tonal"
                title={sp.more}
                loading={q.isFetchingNextPage}
                onPress={() => void q.fetchNextPage()}
              />
            </View>
          ) : null
        }
      />
    </View>
  );
}

function ContentRow({ r, first, last }: { r: SearchResult; first: boolean; last: boolean }) {
  const t = useTheme();
  const st = useStyles();
  const when = ago(r.date);
  const open = () => {
    openResult(r);
  };
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={[
        r.kind,
        r.forum?.title,
        r.title,
        r.snippet,
        when,
        r.replies !== undefined && s.common.posts(r.replies + 1),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={open}
      style={({ pressed }) => [st.card, pressed && { backgroundColor: t.colors.fill }]}
    >
      <View style={st.kindRow}>
        {!!r.kind && (
          <View style={st.kind}>
            <Text variant="footnote" weight="700" color="ink2">
              {r.kind}
            </Text>
          </View>
        )}
        {!!r.forum && (
          <Text variant="footnote" weight="600" color="ink2" style={st.shrink}>
            {r.forum.title}
          </Text>
        )}
      </View>
      <Text variant="headline" weight="700">
        {r.title}
      </Text>
      {!!r.snippet && (
        <Text variant="subhead" color="ink2" numberOfLines={3}>
          {r.snippet}
        </Text>
      )}
      {(!!when || r.replies !== undefined) && (
        <View style={st.kindRow}>
          <Text variant="footnote" color="ink3" style={st.shrink}>
            {when}
          </Text>
          <PostCount replies={r.replies} />
        </View>
      )}
    </Pressable>
  );
}

function RowsSkeleton() {
  const st = useStyles();
  return (
    <View style={st.skel}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={st.skelRow}>
          <Skeleton width="35%" height={12} />
          <Skeleton width="85%" height={18} />
          <Skeleton width="95%" height={12} />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  head: { gap: t.space.l, paddingBottom: t.space.l },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
  // Same cards as the Feed, one per post or thread.
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.space.l,
    gap: t.space.s,
    marginBottom: t.space.m,
    ...t.elevation.card,
  },
  top: { borderTopLeftRadius: t.radius.rowGroup, borderTopRightRadius: t.radius.rowGroup },
  bottom: { borderBottomLeftRadius: t.radius.rowGroup, borderBottomRightRadius: t.radius.rowGroup },
  hairline: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.colors.line },
  kindRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s },
  kind: {
    borderRadius: t.radius.chip,
    paddingHorizontal: 10,
    paddingVertical: t.space.xxs,
    backgroundColor: t.colors.container,
  },
  shrink: { flexShrink: 1 },
  more: { marginTop: t.space.l, alignItems: 'center' },
  skel: { gap: t.space.l },
  skelRow: { gap: t.space.s },
}));
