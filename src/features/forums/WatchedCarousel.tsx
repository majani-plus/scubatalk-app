import { router } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';
import type { ThreadSummary } from 'scubatalk-sdk';
import { ago } from '@/lib/format';
import { useWatchedThreads } from '@/sdk/hooks';
import { useSession } from '@/sdk/session';
import { s } from '@/strings';
import { makeStyles } from '@/theme';
import { Avatar, Button, PostCount, SectionHeader, Text } from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';

/** "Pick up where you left off": unread watched threads. First card harbour, the rest surface; the next one peeks. */
export function WatchedCarousel() {
  const st = useStyles();
  const { loggedIn } = useSession();
  const q = useWatchedThreads(loggedIn);
  const items = (q.data?.items ?? []).filter((x) => x.unread).slice(0, 10);
  if (!loggedIn || !items.length) return null;
  return (
    <View>
      <SectionHeader
        title={s.forums.pickUp}
        action={<Button small variant="plain" title={s.common.seeAll} onPress={() => router.navigate('/')} />}
      />
      <FlatList
        horizontal
        data={items}
        keyExtractor={(x) => String(x.id)}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={st.list}
        style={st.bleed}
        renderItem={({ item, index }) => <Card thread={item} first={index === 0} />}
      />
    </View>
  );
}

function Card({ thread, first }: { thread: ThreadSummary; first: boolean }) {
  const st = useStyles();
  const fg = first ? 'onHarbour' : 'ink';
  const lp = thread.lastPost;
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={[
        s.common.unread,
        thread.forum?.title,
        thread.title,
        lp?.user?.name,
        ago(lp?.date),
        thread.replies !== undefined && s.common.posts(thread.replies + 1),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() => router.push({ pathname: '/thread/[id]', params: { id: thread.id, unread: 1 } })}
      style={({ pressed }) => [st.card, first ? st.first : st.rest, pressed && { opacity: 0.85 }]}
    >
      {!!thread.forum && (
        <View style={[st.forumChip, first && st.forumChipFirst]}>
          <Text variant="footnote" weight="600" color={first ? 'onHarbour' : 'onContainer'} numberOfLines={1}>
            {thread.forum.title}
          </Text>
        </View>
      )}
      <Text variant="headline" color={fg} numberOfLines={3} style={st.flex}>
        {thread.title}
      </Text>
      <View style={st.meta}>
        {!!lp?.user && <Avatar name={lp.user.name} url={lp.user.avatarUrl} size={22} />}
        <Text variant="footnote" color={first ? 'onNavyMuted' : 'ink2'} numberOfLines={1} style={st.flex}>
          {[lp?.user?.name, ago(lp?.date)].filter(Boolean).join(' · ')}
        </Text>
        <PostCount replies={thread.replies} color={first ? 'onNavyMuted' : 'ink3'} />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  bleed: { marginHorizontal: -t.space.l },
  list: { paddingHorizontal: t.space.l, gap: t.space.m },
  card: { width: 260, minHeight: 150, borderRadius: t.radius.card, padding: t.space.l, gap: t.space.s },
  first: { backgroundColor: t.colors.harbour, ...t.elevation.card },
  rest: { backgroundColor: t.colors.surface, ...t.elevation.card },
  forumChip: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
    backgroundColor: t.colors.container,
    maxWidth: '100%',
  },
  forumChipFirst: { backgroundColor: 'rgba(255,255,255,0.16)' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
}));
