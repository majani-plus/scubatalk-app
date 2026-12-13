import type { ReactNode } from 'react';
import { View } from 'react-native';
import { s } from '@/strings';
import { useTheme } from '@/theme';
import { EmptyState, Text } from '@/ui';
import { useAppStatus } from './killSwitch';

/** Replaces the app with a notice when the remote switch is off (or this version is too old). */
export function KillSwitchGate({ children }: { children: ReactNode }) {
  const t = useTheme();
  const status = useAppStatus();
  if (!status.data?.disabled) return children;
  return (
    <View
      style={{ flex: 1, backgroundColor: t.colors.bg, justifyContent: 'center', padding: t.space.xxl, gap: t.space.l }}
    >
      <EmptyState
        icon="error"
        title="ScubaTalk is paused"
        text={status.data.message ?? 'The app is unavailable right now. You can still use ScubaBoard in your browser.'}
      />
      <Text variant="footnote" color="ink3" align="center">
        {s.unofficial}
      </Text>
    </View>
  );
}
