import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, useTheme } from '@/theme';
import { Button, Text } from '@/ui';
import { sx } from './strings';

/** Fit-to-contents form sheet shown when the site ends the session. */
export function SessionExpiredSheet() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.sheet, { paddingBottom: insets.bottom + t.space.l }]}>
      <Text variant="title2" accessibilityRole="header">
        {sx.expiredTitle}
      </Text>
      <Text variant="bodyUI" color="ink2">
        {sx.expiredText}
      </Text>
      <Button block title={sx.expiredLogin} onPress={() => router.replace('/login')} style={st.gap} />
      <Button block variant="plain" title={sx.expiredGuest} onPress={() => router.back()} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  sheet: { backgroundColor: t.colors.surface, padding: t.space.xxl, gap: t.space.m },
  gap: { marginTop: t.space.s },
}));
