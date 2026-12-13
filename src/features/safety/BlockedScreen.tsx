import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, View } from 'react-native';
import type { MemberListItem } from 'scubatalk-client';
import { blockMember, useBlockedMembers } from '@/features/profile/queries';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { errorMessage } from '@/sdk/query';
import { useSession } from '@/sdk/session';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Button, EmptyState, ScreenHeader, Skeleton, Text } from '@/ui';
import { ss } from './strings';

/** Members you block in the app, which syncs with your ScubaBoard ignore list, with Unblock. */
export function BlockedScreen() {
  const t = useTheme();
  const st = useStyles();
  const { loggedIn } = useSession();
  const blocked = useBlockedMembers(loggedIn);
  const q = blocked.query;
  const pull = usePullRefresh(q.refetch, ['ignored']);
  // Blocks the site doesn't list (yet) show the name saved when blocking, or a fallback.
  const rows = blocked.ids.map((id) => blocked.member(id) ?? { id, name: ss.memberNo(id), url: '' });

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
        ListHeaderComponent={
          <View style={st.head}>
            <Text variant="title1" accessibilityRole="header">
              {ss.blockedTitle}
            </Text>
            <Text variant="subhead" color="ink2">
              {ss.blockedNote}
            </Text>
            {q.isPending && !rows.length && (
              <View style={st.skel}>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} height={t.size.touchMin} radius={t.radius.tile} />
                ))}
              </View>
            )}
            {q.isError && !q.data && (
              <EmptyState
                icon="error"
                title={ss.blockedError}
                text={errorMessage(q.error)}
                action={s.common.retry}
                onAction={() => void q.refetch()}
              />
            )}
            {(q.isSuccess || !loggedIn) && rows.length === 0 && <EmptyState icon="block" title={ss.blockedEmpty} />}
          </View>
        }
        onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && void q.fetchNextPage()}
        onEndReachedThreshold={0.6}
        renderItem={({ item }) => <BlockedRow m={item} />}
      />
    </View>
  );
}

function BlockedRow({ m }: { m: MemberListItem }) {
  const t = useTheme();
  const st = useStyles();
  const [busy, setBusy] = useState(false);
  const unblock = async () => {
    setBusy(true);
    try {
      await blockMember(m, false);
    } catch (e) {
      Alert.alert(ss.unblockFailed, errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={st.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[m.name, m.blurb].filter(Boolean).join(', ')}
        onPress={() => router.push({ pathname: '/member/[id]', params: { id: m.id } })}
        style={st.who}
      >
        <Avatar name={m.name} url={m.avatarUrl} size={t.size.avatarMd} />
        <Text variant="headline" style={st.flex}>
          {m.name}
        </Text>
      </Pressable>
      <Button
        small
        variant="tonal"
        title={ss.unblockShort}
        accessibilityLabel={ss.unblock(m.name)}
        loading={busy}
        onPress={() => void unblock()}
      />
    </View>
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
    paddingVertical: t.space.s,
  },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  flex: { flex: 1 },
}));
