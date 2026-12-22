import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

const symbol = require('@/../assets/splash/symbol.png');

/** A tab's large title, after the ScubaTalk symbol (the same on every tab). Grows to fill a title row. */
export function TabTitle({ title }: { title: string }) {
  const t = useTheme();
  return (
    <View style={[styles.row, { gap: t.space.s }]}>
      <Image source={symbol} style={styles.symbol} accessibilityIgnoresInvertColors />
      <Text variant="largeTitle" accessibilityRole="header" style={styles.flex}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  symbol: { width: 28, height: 28, resizeMode: 'contain' },
});
