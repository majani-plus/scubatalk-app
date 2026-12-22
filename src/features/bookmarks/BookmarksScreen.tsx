import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useState } from 'react';
import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import type { Bookmark } from 'scubatalk-sdk';
import { SessionChecking } from '@/features/account/SessionChecking';
import { openResult } from '@/features/content/links';
import { ago } from '@/lib/format';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { errorMessage } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { ActionSheet, Avatar, Chip, EmptyState, ScreenHeader, Skeleton, Text } from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';
import { BookmarkEditSheet } from './BookmarkEditSheet';
import { mergeLabels, showSnippet } from './labels';
import { removeBookmark, useBookmarkLabels, useBookmarks } from './queries';
import { sb } from './strings';

/** Your bookmarked posts as Feed-style cards, filterable by label. */
export function BookmarksScreen() {
  const t = useTheme();
  const st = useStyles();
  const { loggedIn, checking } = useSession();
  const [label, setLabel] = useState<string>();
  const q = useBookmarks(loggedIn, label);
  const pull = usePullRefresh(q.refetch, ['bookmarks', label ?? '']);
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  // All your labels, plus any seen on rows (the chips stay put while one label is picked).
  const all = useBookmarkLabels(loggedIn);
  const [seen, setSeen] = useState<string[]>([]);
  const fresh = [...new Set(items.flatMap((b) => b.labels))].filter((l) => !seen.includes(l));
  if (fresh.length) setSeen([...seen, ...fresh]);
  const labels = mergeLabels(all.data ?? [], seen);
  const [menu, setMenu] = useState<Bookmark>();
  const [editing, setEditing] = useState<number>();

  return (
    <View style={st.screen}>
      <ScreenHeader />
      <FlashList
        // Header content (banners, chips, states) changes height after rows load: keep the top in view.
        maintainVisibleContentPosition={{ disabled: true }}
        data={loggedIn ? items : []}
        keyExtractor={(b, i) => `${b.postId ?? b.url}-${i}`}
        contentContainerStyle={{ paddingHorizontal: t.space.l, paddingBottom: 140 }}
        refreshControl={
          loggedIn ? (
            <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
          ) : undefined
        }
        onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && void q.fetchNextPage()}
        ListHeaderComponent={
          <View style={st.head}>
            <Text variant="title1" accessibilityRole="header">
              {sb.title}
            </Text>
            {labels.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips}>
                <Chip label={sb.all} strong={!label} onPress={() => setLabel(undefined)} />
                {labels.map((l) => (
                  <Chip key={l} label={l} strong={label === l} onPress={() => setLabel(l)} />
                ))}
              </ScrollView>
            )}
            {!loggedIn && checking ? (
              <SessionChecking />
            ) : !loggedIn ? (
              <EmptyState
                icon="key"
                title={sb.guest}
                text={sb.guestText}
                action={sb.login}
                onAction={() => router.push('/login')}
              />
            ) : q.isPending ? (
              <View style={st.skel}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={[st.card, st.skelCard]}>
                    <Skeleton width="80%" height={18} />
                    <Skeleton width="95%" height={12} />
                    <Skeleton width="50%" height={12} />
                  </View>
                ))}
              </View>
            ) : q.isError && !q.data ? (
              <EmptyState
                icon="error"
                title={sb.loadError}
                text={errorMessage(q.error)}
                action={s.common.retry}
                onAction={() => void q.refetch()}
              />
            ) : !items.length ? (
              <EmptyState icon="bookmark" title={sb.empty} text={sb.emptyText} />
            ) : null}
          </View>
        }
        ItemSeparatorComponent={() => <View style={st.gap} />}
        renderItem={({ item }) => (
          <BookmarkCard
            b={item}
            onLongPress={
              item.postId
                ? () => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setMenu(item);
                  }
                : undefined
            }
          />
        )}
        ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator style={st.more} color={t.colors.ink3} /> : null}
      />
      <ActionSheet
        visible={!!menu}
        cancel={sb.cancel}
        onClose={() => setMenu(undefined)}
        actions={
          menu?.postId
            ? [
                {
                  icon: 'edit',
                  label: sb.edit,
                  run: () => {
                    if (guardWrite()) setEditing(menu.postId);
                  },
                },
                {
                  icon: 'bookmark',
                  label: sb.removeBookmark,
                  destructive: true,
                  run: async () => {
                    if (!guardWrite() || !menu.postId) return;
                    try {
                      await removeBookmark(menu.postId);
                    } catch (e) {
                      Alert.alert(sb.failed, errorMessage(e));
                    }
                  },
                },
              ]
            : []
        }
      />
      <BookmarkEditSheet postId={editing} onClose={() => setEditing(undefined)} />
    </View>
  );
}

function BookmarkCard({ b, onLongPress }: { b: Bookmark; onLongPress?: () => void }) {
  const st = useStyles();
  const meta = [b.author?.name, ago(b.date)].filter(Boolean).join(' · ');
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={[b.labels.join(', '), b.title, showSnippet(b) && b.snippet, b.note, meta]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={onLongPress ? sb.options : undefined}
      onPress={() => void openResult(b)}
      onLongPress={onLongPress}
      accessibilityActions={onLongPress ? [{ name: 'longpress', label: sb.edit }] : undefined}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'longpress' && onLongPress?.()}
      style={({ pressed }) => [st.card, pressed && st.pressed]}
    >
      {b.labels.length > 0 && (
        <View style={st.labels}>
          {b.labels.map((l) => (
            <View key={l} style={st.labelChip}>
              <Text variant="footnote" weight="600" color="onContainer" numberOfLines={1}>
                {l}
              </Text>
            </View>
          ))}
        </View>
      )}
      <Text variant="headline" weight="600">
        {b.title}
      </Text>
      {showSnippet(b) && (
        <Text variant="subhead" color="ink2" numberOfLines={3}>
          {b.snippet}
        </Text>
      )}
      {!!b.note && (
        <Text variant="footnote" color="ink2" style={st.note}>
          {b.note}
        </Text>
      )}
      {!!meta && (
        <View style={st.meta}>
          {!!b.author && <Avatar name={b.author.name} url={b.author.avatarUrl} size={28} />}
          <Text variant="footnote" color="ink2" style={st.flex}>
            {meta}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  head: { gap: t.space.l, paddingBottom: t.space.l },
  chips: { gap: t.space.s },
  gap: { height: t.space.m },
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.space.l,
    gap: t.space.s,
    ...t.elevation.card,
  },
  pressed: { backgroundColor: t.colors.fill },
  labels: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.xs },
  labelChip: {
    flexShrink: 1,
    borderRadius: t.radius.chip,
    paddingHorizontal: 10,
    paddingVertical: t.space.xxs,
    backgroundColor: t.colors.container,
  },
  note: { fontStyle: 'italic' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: t.space.s, marginTop: t.space.xs },
  more: { marginTop: t.space.l },
  skel: { gap: t.space.m },
  skelCard: { gap: t.space.m },
}));
