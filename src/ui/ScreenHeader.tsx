import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { s } from '@/strings';
import { useTheme } from '@/theme';
import { IconButton } from './Button';

/** Sub-page header: circular Back on the left, actions on the right; the title lives in the content. */
export function ScreenHeader({ actions }: { actions?: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.bar,
        { paddingTop: insets.top + t.space.xs, paddingHorizontal: t.space.l, paddingBottom: t.space.s },
      ]}
    >
      <IconButton
        icon="back"
        label={s.common.back}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <View style={[styles.actions, { gap: t.space.s }]}>{actions}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row' },
});
