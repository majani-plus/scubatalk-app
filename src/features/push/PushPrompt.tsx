import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { errorMessage } from '@/sdk/query';
import { useSession } from '@/sdk/session';
import { storage } from '@/services/storage';
import { useTheme } from '@/theme';
import { Button, Text } from '@/ui';
import { enablePush, pushAvailable, usePushEnabled } from './push';
import { pushStrings as ps } from './strings';

const DISMISSED = 'push.promptDismissed';

/**
 * Asks once, in context, before the system prompt: signed-in members with push off see this on Alerts
 * until they turn it on or tap Not now. Settings keeps the switch either way.
 */
export function PushPrompt() {
  const t = useTheme();
  const { loggedIn } = useSession();
  const enabled = usePushEnabled();
  const [hidden, setHidden] = useState(() => storage.getBoolean(DISMISSED) ?? false);
  const [busy, setBusy] = useState(false);
  if (!loggedIn || !pushAvailable() || enabled !== false || hidden) return null;
  const dismiss = () => {
    storage.set(DISMISSED, true);
    setHidden(true);
  };
  const turnOn = async () => {
    setBusy(true);
    try {
      const r = await enablePush();
      if (r === 'denied')
        Alert.alert(ps.title, ps.denied, [
          { text: 'OK' },
          { text: ps.openSettings, onPress: () => void Linking.openSettings() },
        ]);
      if (r !== 'enabled') dismiss();
    } catch (e) {
      Alert.alert(ps.title, `${ps.enableError} ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ backgroundColor: t.colors.navy, borderRadius: t.radius.card, padding: t.space.l, gap: t.space.m }}>
      <Text variant="headline" color="onNavy">
        {ps.promptTitle}
      </Text>
      <Text variant="subhead" color="onNavyMuted">
        {ps.description}
      </Text>
      <View style={{ flexDirection: 'row', gap: t.space.s }}>
        <Button small title={ps.turnOn} loading={busy} onPress={() => void turnOn()} />
        <Button small variant="plain" title={ps.notNow} onPress={dismiss} />
      </View>
    </View>
  );
}
