import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SessionExpiredSheet } from '@/features/states/SessionExpiredSheet';
import { useTheme } from '@/theme';

// Transparent modal with a bottom card: formSheet with fitToContents anchors to the top here.
export default function SessionExpiredRoute() {
  const t = useTheme();
  return (
    <View style={[styles.fill, { backgroundColor: t.colors.scrim }]}>
      <Pressable style={styles.fill} accessibilityLabel="Close" onPress={() => router.back()} />
      <View style={{ borderTopLeftRadius: t.radius.sheet, borderTopRightRadius: t.radius.sheet, overflow: 'hidden' }}>
        <SessionExpiredSheet />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
