import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { errorMessage } from '@/sdk/query';
import { makeStyles } from '@/theme';
import { BottomSheet, Button, Text, TextField } from '@/ui';
import { reportChat } from './queries';
import { sChat as s } from './strings';

/** Report a chat message to the moderators: a bottom sheet with a reason. `id` set = open. */
export function ChatReportSheet({ id, onClose }: { id?: number; onClose: () => void }) {
  const st = useStyles();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);

  const close = () => {
    setReason('');
    setError(undefined);
    setSent(false);
    onClose();
  };
  const send = async () => {
    if (!id) return;
    if (!reason.trim()) return setError(s.needReason);
    setBusy(true);
    setError(undefined);
    try {
      await reportChat(id, reason.trim());
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSent(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={!!id} onClose={close} padded={false} expandable>
      <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
        <Text variant="title2" accessibilityRole="header">
          {s.reportTitle}
        </Text>
        <Text variant="subhead" color="ink2">
          {s.reportHelp}
        </Text>
        {sent ? (
          <>
            <Text variant="bodyUI" accessibilityLiveRegion="polite">
              {s.reported}
            </Text>
            <Button title={s.done} block onPress={close} />
          </>
        ) : (
          <>
            <TextField
              label={s.reason}
              placeholder={s.reasonPlaceholder}
              value={reason}
              onChangeText={setReason}
              multiline
              error={error}
              autoFocus
            />
            <Button title={s.send} block loading={busy} onPress={() => void send()} />
            <Button variant="plain" title={s.cancel} onPress={close} />
          </>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  body: { padding: t.space.xxl, gap: t.space.l },
}));
