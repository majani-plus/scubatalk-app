import { StyleSheet } from 'react-native';
import { useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { AnimatedPressable, usePressScale } from './motion';
import { Text } from './Text';

/** Floating action ("New thread", "Upload"): brick red capsule with real shadow. Place it above the tab bar. */
export function FloatingButton({
  title,
  icon = 'add',
  onPress,
}: {
  title: string;
  icon?: IconName;
  onPress: () => void;
}) {
  const t = useTheme();
  const press = usePressScale(0.96);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.fab,
        { backgroundColor: t.colors.action, minHeight: t.size.buttonHeight, paddingHorizontal: t.space.xl },
        t.elevation.floating,
        press.style,
      ]}
    >
      <Icon name={icon} color="onAction" size={20} />
      <Text variant="headline" color="onAction">
        {title}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  fab: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, alignSelf: 'flex-end' },
});
