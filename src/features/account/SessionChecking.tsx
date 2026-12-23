import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';
import { useTheme } from '@/theme';
import { Text } from '@/ui';

/** Shown instead of a "Log in" prompt while the first page of the launch is still loading. */
export function SessionChecking() {
  const t = useTheme();
  useEffect(() => {
    // Opened straight here (a notification, a link), no other screen may load a page: ask, or this never ends.
    const timer = setTimeout(() => {
      void queryClient
        .fetchQuery({ queryKey: ['session-check'], queryFn: async () => (await db.auth.me()) ?? null, gcTime: 0 })
        .catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, []);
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
