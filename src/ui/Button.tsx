import * as Haptics from 'expo-haptics';
import { ActivityIndicator, type PressableProps, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { type ThemeColors, useTheme } from '@/theme';
import { Badge } from './Chip';
import { Icon, type IconName } from './Icon';
import { AnimatedPressable, usePressScale } from './motion';
import { Text } from './Text';

type Variant = 'action' | 'tonal' | 'plain' | 'navy';
const roles: Record<Variant, [keyof ThemeColors | null, keyof ThemeColors]> = {
  action: ['action', 'onAction'],
  tonal: ['container', 'onContainer'],
  navy: ['harbour', 'onHarbour'],
  plain: [null, 'link'],
};

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  style?: StyleProp<ViewStyle>;
  title: string;
  variant?: Variant;
  small?: boolean;
  icon?: IconName;
  loading?: boolean;
  /** Stretch to the container width. */
  block?: boolean;
};

/** Capsule button. `action` (brick red) is for the one primary action on a screen. */
export function Button({
  title,
  variant = 'action',
  small,
  icon,
  loading,
  block,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const t = useTheme();
  const [bg, fg] = roles[variant];
  const off = disabled || loading;
  // Text-only buttons have no surface for the scale to read against, so they also dim.
  const press = usePressScale(0.97, rest, { base: off ? 0.5 : 1, pressed: variant === 'plain' ? 0.6 : 1 });
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      hitSlop={small ? 6 : 0}
      {...rest}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.base,
        {
          minHeight: small ? t.size.buttonHeightSmall : t.size.buttonHeight,
          paddingHorizontal: small ? t.space.l : t.space.xxl,
          backgroundColor: bg ? t.colors[bg] : 'transparent',
        },
        block && styles.block,
        style,
        press.style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={t.colors[fg]} />
      ) : (
        <>
          {icon && <Icon name={icon} color={fg} size={small ? 16 : 20} />}
          <Text variant={small ? 'subhead' : 'headline'} weight="700" color={fg}>
            {title}
          </Text>
        </>
      )}
    </AnimatedPressable>
  );
}

export type IconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  style?: StyleProp<ViewStyle>;
  icon: IconName;
  /** Required: names the action ("Reply", "Watch forum"). */
  label: string;
  filled?: boolean;
  /** Count badge (announced with the label). */
  badge?: number;
  /** 'surface' circle (headers, posts) or 'none' (toolbars). */
  tone?: 'surface' | 'fill' | 'none';
  color?: keyof ThemeColors;
  size?: number;
  /** Glyph size; defaults to 45% of `size`. */
  iconSize?: number;
};

/** Circular icon-only button, 44pt. `disabled` dims it to 40% and ignores presses. */
export function IconButton({
  icon,
  label,
  filled,
  badge,
  tone = 'surface',
  color = 'ink',
  size,
  iconSize,
  onPress,
  disabled,
  style,
  ...rest
}: IconButtonProps) {
  const t = useTheme();
  const d = size ?? t.size.touchMin;
  // Small round targets need a deeper press than a capsule for the scale to read.
  const press = usePressScale(0.9, rest);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={Math.max(0, (t.size.touchMin - d) / 2)}
      {...rest}
      onPress={(e) => {
        Haptics.selectionAsync();
        onPress?.(e);
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.round,
        {
          width: d,
          height: d,
          borderRadius: d / 2,
          backgroundColor: tone === 'surface' ? t.colors.surface : tone === 'fill' ? t.colors.fill : 'transparent',
          opacity: disabled ? 0.4 : 1,
        },
        tone === 'surface' && t.elevation.control,
        style,
        press.style,
      ]}
    >
      <Icon name={icon} filled={filled} color={color} size={iconSize ?? Math.round(d * 0.45)} />
      {!!badge && (
        <View style={styles.badge}>
          <Badge count={badge} />
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  block: { alignSelf: 'stretch' },
  round: { alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4 },
});
