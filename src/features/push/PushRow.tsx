import { useState } from 'react';
import { Alert, Linking, Switch } from 'react-native';
import { errorMessage } from '@/sdk/query';
import { useTheme } from '@/theme';
import { Row } from '@/ui';
import { disablePush, enablePush, pushAvailable, usePushEnabled } from './push';
import { pushStrings as ps } from './strings';

/** Settings row for push. Hidden in builds without a relay URL or the native module. */
export function PushRow() {
  const t = useTheme();
  const enabled = usePushEnabled();
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useState<boolean>();
  if (!pushAvailable()) return null;
  const value = on ?? !!enabled;
  const change = async (next: boolean) => {
    if (busy) return;
    setBusy(true);
    setOn(next);
    try {
      if (!next) await disablePush();
      else {
        const r = await enablePush();
        if (r !== 'enabled') setOn(false);
        if (r === 'denied')
          Alert.alert(ps.title, ps.denied, [
            { text: 'OK' },
            { text: ps.openSettings, onPress: () => void Linking.openSettings() },
          ]);
      }
    } catch (e) {
      setOn(!next);
      Alert.alert(ps.title, `${ps.enableError} ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Row
      title={ps.title}
      subtitle={ps.privacy}
      onPress={() => void change(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, busy }}
      trailing={
        <Switch
          value={value}
          disabled={busy || enabled === undefined}
          onValueChange={(v) => void change(v)}
          trackColor={{ true: t.colors.harbour, false: t.colors.fillStrong }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      }
    />
  );
}
