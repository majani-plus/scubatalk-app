import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSession } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { Icon, Text } from '@/ui';
import { lastMessage, useChatRoom } from './queries';
import { sChat as s } from './strings';

/**
 * The chat's row on Forums home, for members only (the site hides the chat from guests). Shares the chat
 * screen's query, fetched at most every ten minutes while Forums is in view.
 */
export function ChatEntry() {
  const t = useTheme();
  const st = useStyles();
  const { loggedIn } = useSession();
  const q = useChatRoom(loggedIn);
  if (!loggedIn) return null;
  const last = lastMessage(q.data);
  const line = last ? s.lastMessage(last.date) : q.data ? s.quiet : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[s.title, line].filter(Boolean).join(', ')}
      accessibilityHint={s.entryHint}
      onPress={() => router.push('/chat')}
      style={({ pressed }) => [st.row, pressed && { backgroundColor: t.colors.fill }]}
    >
      <View style={st.tile}>
        <Icon name="forums" color="navy" />
      </View>
      <View style={st.flex}>
        <Text variant="headline">{q.data?.name || s.title}</Text>
        {!!line && (
          <Text variant="footnote" color="ink2" numberOfLines={1}>
            {line}
          </Text>
        )}
      </View>
      <Icon name="chevron" size={14} color="iconMuted" />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    padding: t.space.l,
    marginTop: t.space.l,
    borderRadius: t.radius.rowGroup,
    backgroundColor: t.colors.surface,
  },
  tile: {
    width: t.size.iconTile,
    height: t.size.iconTile,
    borderRadius: t.radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.container,
  },
}));
