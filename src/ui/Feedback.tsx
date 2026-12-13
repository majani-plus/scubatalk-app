import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { fadeIn, fadeOut, riseIn } from './motion';
import { Text } from './Text';

/**
 * Loading placeholder; pulses gently (still under Reduce Motion). Fades out as it unmounts, so the
 * content that replaces it dissolves in instead of cutting.
 */
export function Skeleton({
  width,
  height = 14,
  radius = 7,
  style,
}: {
  width?: ViewStyle['width'];
  height?: number;
  radius?: number;
  style?: ViewStyle;
}) {
  const t = useTheme();
  const o = useSharedValue(1);
  useEffect(() => {
    o.set(withRepeat(withTiming(0.5, { duration: 800, reduceMotion: ReduceMotion.System }), -1, true));
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.get() }));
  // Pulse inside, exit outside: an exit fade starts from opacity 1, so on the pulsing view it would flash.
  return (
    <Animated.View exiting={fadeOut} accessibilityElementsHidden style={[{ width: width ?? '100%', height }, style]}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: t.colors.fillStrong }, a]}
      />
    </Animated.View>
  );
}

/**
 * Full-width notice: offline (navy, with Retry), warning (amber), info. Settles in from just above and
 * fades out. It also animates when it mounts with its screen; wrap a banner that should only animate
 * when it appears later in `<LayoutAnimationConfig skipEntering>`.
 */
export function Banner({
  tone = 'navy',
  icon,
  text,
  action,
  onAction,
}: {
  tone?: 'navy' | 'warning';
  icon?: IconName;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  const t = useTheme();
  const reduce = useReducedMotion();
  const navy = tone === 'navy';
  return (
    <Animated.View
      entering={riseIn(-6, reduce)}
      exiting={fadeOut}
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: navy ? t.colors.navy : t.colors.warningContainer,
          borderRadius: t.radius.input,
          padding: t.space.m,
          gap: t.space.m,
        },
      ]}
    >
      {icon && <Icon name={icon} color={navy ? 'onNavy' : 'onWarningContainer'} size={18} />}
      <Text variant="subhead" weight="600" color={navy ? 'onNavy' : 'onWarningContainer'} style={styles.flex}>
        {text}
      </Text>
      {action && onAction && <Button small variant={navy ? 'tonal' : 'plain'} title={action} onPress={onAction} />}
    </Animated.View>
  );
}

/** Empty / error state: icon tile, title, one line of help, one tonal action. Fades in (opacity only). */
export function EmptyState({
  icon = 'check',
  title,
  text,
  action,
  onAction,
}: {
  icon?: IconName;
  title: string;
  text?: string;
  action?: string;
  onAction?: () => void;
}) {
  const t = useTheme();
  return (
    <Animated.View entering={fadeIn} style={[styles.empty, { padding: t.space.xxxl, gap: t.space.m }]}>
      <View style={[styles.tile, { backgroundColor: t.colors.container, borderRadius: t.radius.tile * 1.5 }]}>
        <Icon name={icon} color="navy" size={28} />
      </View>
      <Text variant="title3" align="center" accessibilityRole="header">
        {title}
      </Text>
      {!!text && (
        <Text variant="subhead" color="ink2" align="center">
          {text}
        </Text>
      )}
      {action && onAction && <Button variant="tonal" title={action} onPress={onAction} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  empty: { alignItems: 'center' },
  tile: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
});
