import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, RefreshControl, View } from 'react-native';
import type { MemberListItem } from 'scubatalk-sdk';
import { idParam } from '@/lib/format';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { errorMessage } from '@/sdk/query';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Button, EmptyState, Icon, ScreenHeader, Skeleton, Text } from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';
import { useFollowList, useMember } from './queries';
import { sp } from './strings';

/** A member's followers, or the members they follow. Rows open the profile. */
export function FollowListScreen({ kind }: { kind: 'followers' | 'following' }) {
  const t = useTheme();
  const st = useStyles();
  const id = idParam(useLocalSearchParams<{ id: string }>().id);
  const name = useMember(id).data?.name ?? '';
  const q = useFollowList(id, kind);
  const pull = usePullRefresh(q.refetch, ['member-follows', kind, id]);
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={st.screen}>
      <ScreenHeader />
      <FlashList
        // Header content (banners, chips, states) changes height after rows load: keep the top in view.
        maintainVisibleContentPosition={{ disabled: true }}
        data={rows}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ paddingHorizontal: t.space.l, paddingBottom: 160 }}
        refreshControl={
          <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
        }
        onEndReached={() => {
          if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={st.head}>
            <Text variant="title1" accessibilityRole="header">
              {kind === 'followers' ? sp.followersTitle(name) : sp.followingTitle(name)}
            </Text>
            {q.isPending && (
              <View style={st.skel}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} height={t.size.touchMin} radius={t.radius.tile} />
                ))}
              </View>
            )}
            {q.isError && !q.data && (
              <EmptyState
                icon="error"
                title={sp.followsError}
                text={errorMessage(q.error)}
                action={s.common.retry}
                onAction={() => void q.refetch()}
              />
            )}
            {q.isSuccess && rows.length === 0 && (
              <EmptyState icon="follow" title={kind === 'followers' ? sp.followersEmpty : sp.followingEmpty} />
            )}
          </View>
        }
        renderItem={({ item }) => <MemberRow m={item} />}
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

function MemberRow({ m }: { m: MemberListItem }) {
  const t = useTheme();
  const st = useStyles();
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={[m.name, m.blurb].filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/member/[id]', params: { id: m.id } })}
      style={({ pressed }) => [st.row, pressed && { backgroundColor: t.colors.fill }]}
    >
      <Avatar name={m.name} url={m.avatarUrl} size={t.size.avatarMd} />
      <View style={st.text}>
        <Text variant="headline">{m.name}</Text>
        {!!m.blurb && (
          <Text variant="footnote" color="ink2" numberOfLines={2}>
            {m.blurb}
          </Text>
        )}
      </View>
      <Icon name="chevron" size={14} color="iconMuted" />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  head: { gap: t.space.m, paddingBottom: t.space.l },
  skel: { gap: t.space.s },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    minHeight: t.size.touchMin,
    paddingVertical: t.space.m,
    paddingHorizontal: t.space.s,
    borderRadius: t.radius.tile,
  },
  text: { flex: 1, minWidth: 0, gap: t.space.xxs },
  more: { alignItems: 'center', paddingVertical: t.space.l },
}));
