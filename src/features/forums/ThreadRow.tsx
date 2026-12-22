import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { ThreadSummary } from 'scubatalk-sdk';
import { ago } from '@/lib/format';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Icon, PostCount, PrefixChip, Text, UnreadDot } from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';

/** One thread in a list: author avatar, prefix, title, who posted, post count and when. Opens the thread. */
export function ThreadRow({
  thread,
  first,
  last,
  onOpen,
  showForum,
}: {
  thread: ThreadSummary;
  first: boolean;
  last: boolean;
  /** Instead of opening the thread straight away (rows in a sheet open it after the sheet closes). */
  onOpen?: () => void;
  /** Name the thread's forum too (lists that mix forums, like "Similar threads"). */
  showForum?: boolean;
}) {
  const t = useTheme();
  const st = useStyles();
  const lp = thread.lastPost;
  const who = [
    showForum && thread.forum?.title,
    thread.author?.name,
    lp?.user && lp.user.name !== thread.author?.name ? lp.user.name : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  const replies = thread.replies;
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={[
        thread.unread && s.common.unread,
        thread.prefix,
        thread.locked && s.forum.locked,
        thread.title,
        who,
        replies !== undefined && s.common.posts(replies + 1),
        ago(lp?.date ?? thread.startDate),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={
        onOpen ??
        (() => router.push({ pathname: '/thread/[id]', params: { id: thread.id, unread: thread.unread ? 1 : 0 } }))
      }
      style={({ pressed }) => [
        st.row,
        first && st.top,
        last && st.bottom,
        !last && { borderBottomWidth: 0.5, borderBottomColor: t.colors.line },
        pressed && { backgroundColor: t.colors.fill },
      ]}
    >
      <View>
        <Avatar name={thread.author?.name ?? '?'} url={thread.author?.avatarUrl} />
        {thread.unread && (
          <View style={st.dot}>
            <UnreadDot size={10} />
          </View>
        )}
      </View>
      <View style={st.body}>
        {(thread.prefix || thread.locked) && (
          <View style={st.chips}>
            {!!thread.prefix && <PrefixChip label={thread.prefix} />}
            {thread.locked && <Icon name="lock" size={14} color="ink3" />}
          </View>
        )}
        <Text variant="headline" weight={thread.unread ? '700' : '500'}>
          {thread.title}
        </Text>
        <Text variant="footnote" color="ink2" numberOfLines={1}>
          {who}
        </Text>
      </View>
      <View style={st.right}>
        <PostCount replies={replies} color={thread.unread ? 'actionText' : 'ink3'} />
        <Text variant="footnote" color={thread.unread ? 'actionText' : 'ink3'} tabular>
          {ago(lp?.date ?? thread.startDate)}
        </Text>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', gap: t.space.m, padding: t.space.l, backgroundColor: t.colors.surface },
  top: { borderTopLeftRadius: t.radius.rowGroup, borderTopRightRadius: t.radius.rowGroup },
  bottom: { borderBottomLeftRadius: t.radius.rowGroup, borderBottomRightRadius: t.radius.rowGroup },
  dot: { position: 'absolute', top: -2, left: -2 },
  body: { flex: 1, gap: 4 },
  chips: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  right: { alignItems: 'flex-end', gap: 4 },
}));
