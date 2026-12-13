import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import type { ForumNode } from 'scubatalk-client';
import { SwitchRow } from '@/features/settings/account/AccountForm';
import { makeStyles } from '@/theme';
import { BottomSheet, Button, Icon, ListGroup, Row, Text } from '@/ui';
import { sw } from './strings';

export type ForumWatch = NonNullable<ForumNode['watch']>;
const DEFAULT: ForumWatch = { notify: 'thread', alerts: true, email: false };

/**
 * How to watch a forum: new threads or no notifications, alerts and/or email, or stop. Starts from how you
 * watch it now (`current`; undefined = not watching). Every choice is sent, so nothing falls back to a default.
 */
export function WatchSheet({
  visible,
  current,
  onSave,
  onStop,
  onClose,
}: {
  visible: boolean;
  current?: ForumWatch;
  onSave: (w: ForumWatch) => void;
  onStop: () => void;
  onClose: () => void;
}) {
  const st = useStyles();
  const { height } = useWindowDimensions();
  const [draft, setDraft] = useState(current ?? DEFAULT);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(current ?? DEFAULT);
  }
  const set = (patch: Partial<ForumWatch>) => setDraft((d) => ({ ...d, ...patch }));
  const notifying = draft.notify !== 'none';

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView style={{ maxHeight: height * 0.75 }} contentContainerStyle={st.body}>
        <Text variant="title3" accessibilityRole="header">
          {sw.title}
        </Text>
        <Text variant="subhead" color="ink2">
          {sw.intro}
        </Text>
        <ListGroup>
          {(
            [
              ['thread', sw.newThreads, sw.newThreadsText],
              ['none', sw.none, sw.noneText],
            ] as const
          ).map(([v, title, text]) => (
            <Row
              key={v}
              title={title}
              subtitle={text}
              a11yExtra={sw.notify}
              accessibilityRole="radio"
              accessibilityState={{ checked: draft.notify === v || (v === 'thread' && draft.notify === 'message') }}
              onPress={() => set({ notify: v })}
              trailing={
                draft.notify === v || (v === 'thread' && draft.notify === 'message') ? (
                  <Icon name="check" size={18} color="harbour" />
                ) : undefined
              }
            />
          ))}
        </ListGroup>
        {notifying && (
          <ListGroup>
            <SwitchRow
              title={sw.alerts}
              subtitle={sw.alertsText}
              value={draft.alerts}
              onChange={(alerts) => set({ alerts })}
            />
            <SwitchRow
              title={sw.email}
              subtitle={sw.emailText}
              value={draft.email}
              onChange={(email) => set({ email })}
            />
          </ListGroup>
        )}
        <View style={st.buttons}>
          <Button title={current ? sw.save : sw.watch} block onPress={() => onSave(draft)} />
          {!!current && <Button variant="plain" title={sw.stop} onPress={onStop} />}
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.space.m, paddingBottom: t.space.s },
  buttons: { gap: t.space.xs, marginTop: t.space.s },
}));
