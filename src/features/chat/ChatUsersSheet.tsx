import { ScrollView, useWindowDimensions, View } from 'react-native';
import type { ChatUser } from 'scubatalk-client';
import { makeStyles } from '@/theme';
import { Avatar, BottomSheet, Text } from '@/ui';
import { sChat as s } from './strings';

/** Who's in the room (from the room page and polls). Read-only: nothing here joins or leaves. */
export function ChatUsersSheet({
  visible,
  users,
  onClose,
}: {
  visible: boolean;
  users: ChatUser[];
  onClose: () => void;
}) {
  const st = useStyles();
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text variant="title3" accessibilityRole="header">
        {s.hereTitle}
      </Text>
      <Text variant="footnote" color="ink2" style={st.note}>
        {s.hereNote}
      </Text>
      <ScrollView style={{ maxHeight: height * 0.6 }} contentContainerStyle={st.list}>
        {users.length === 0 ? (
          <Text variant="subhead" color="ink3">
            {s.hereEmpty}
          </Text>
        ) : (
          users.map((u) => {
            const state = u.activity === 'idle' ? s.idle : u.activity === 'active' ? s.active : undefined;
            const meta = [state, u.lastActive && s.activeAgo(u.lastActive)].filter(Boolean).join(' · ');
            return (
              <View
                key={u.id}
                style={st.row}
                accessible
                accessibilityLabel={[u.name, u.status, meta].filter(Boolean).join(', ')}
              >
                <Avatar name={u.name} url={u.avatarUrl} online={u.activity === 'active'} />
                <View style={st.flex}>
                  <Text variant="headline" numberOfLines={1}>
                    {u.name}
                  </Text>
                  {!!u.status && (
                    <Text variant="subhead" color="ink2" numberOfLines={2}>
                      {u.status}
                    </Text>
                  )}
                  {!!meta && (
                    <Text variant="footnote" color="ink3">
                      {meta}
                    </Text>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  note: { marginTop: t.space.xxs, marginBottom: t.space.m },
  list: { gap: t.space.m, paddingBottom: t.space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
}));
