import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '@/theme';
import { Text } from '@/ui';

/** Shown instead of a "Log in" prompt while the first page of the launch is still loading. */
export function SessionChecking() {
  const t = useTheme();
  return (
    <View
      style={{ alignItems: 'center', gap: t.space.m, padding: t.space.xxxl }}
      accessible
      accessibilityLabel="Checking your login"
      accessibilityLiveRegion="polite"
    >
      <ActivityIndicator color={t.colors.ink3} />
      <Text variant="subhead" color="ink2">
        Checking your login…
      </Text>
    </View>
  );
}
