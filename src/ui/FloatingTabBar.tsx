import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import Animated, {
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ThemeColors, useTheme } from '@/theme';
import { AnimatedPressable, ease, ms } from './motion';
import { Text } from './Text';

/** Bar height at the default text size: a 52 dp item plus 6 dp padding above and below. */
const BAR = 64;
const PAD = 6;
const ITEM = BAR - PAD * 2;
const MAX_WIDTH = 520;
const BORDER = StyleSheet.hairlineWidth;

/**
 * Bottom space a tab screen's scroll content (and anything floating, like a FAB) must clear.
 * Android: the floating bar plus its gap above the system nav, plus breathing room. iOS: the
 * NativeTabs value the screens already use.
 */
export function useTabBarSpace() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return Platform.OS === 'ios' ? 140 : insets.bottom + t.space.s + BAR + t.space.l;
}

/**
 * Android tab bar for expo-router JS `Tabs`: a floating pill over the content, inset from the
 * screen edges and lifted above the system nav. One filled pill slides behind the selected item's
 * icon and label. It clips a second, accent-coloured copy of the items, so colour changes exactly
 * at the pill's edge as it slides (no flash, transform only). Reduce Motion: the pill jumps and fades.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const keyboard = useKeyboardState((k) => k.isVisible);

  const dark = t.scheme === 'dark';
  // The iOS accent (navy, link blue in dark mode) as the pill; content in the opposite colour.
  const accent: keyof ThemeColors = dark ? 'link' : 'navy';
  const onAccent: keyof ThemeColors = dark ? 'navy' : 'onNavy';

  const barWidth = Math.min(MAX_WIDTH, width - insets.left - insets.right - t.space.m * 2);
  const rowWidth = barWidth - PAD * 2 - BORDER * 2;
  const itemWidth = rowWidth / state.routes.length;

  const target = state.index * itemWidth;
  const x = useSharedValue(target);
  const fade = useSharedValue(1);
  const pressed = useSharedValue(-1);
  const scale = useSharedValue(1);

  useEffect(() => {
    // System: jumps under Reduce Motion, where the fade below takes over.
    x.set(
      withTiming(target, {
        duration: ms.enter,
        easing: ease.out,
        reduceMotion: ReduceMotion.System,
      }),
    );
    if (reduce) {
      fade.set(
        withSequence(
          withTiming(0, { duration: 0 }),
          withTiming(1, {
            duration: ms.enter,
            easing: ease.out,
            reduceMotion: ReduceMotion.Never,
          }),
        ),
      );
    }
  }, [target, reduce, x, fade]);

  const pillStyle = useAnimatedStyle(() => ({
    opacity: fade.get(),
    transform: [{ translateX: x.get() }],
  }));
  const counterStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -x.get() }],
  }));

  if (keyboard) return null;

  const items = (active: boolean) =>
    state.routes.map((route, index) => (
      <Item
        key={route.key}
        descriptors={descriptors}
        routeKey={route.key}
        index={index}
        width={itemWidth}
        color={active ? onAccent : 'ink3'}
        active={active}
        pressed={pressed}
        scale={scale}
      />
    ));

  return (
    <View
      pointerEvents="box-none"
      style={[
        st.wrap,
        {
          bottom: insets.bottom + t.space.s,
          left: insets.left,
          right: insets.right,
        },
      ]}
    >
      <View
        accessibilityRole="tablist"
        style={[
          st.bar,
          t.elevation.floating,
          {
            width: barWidth,
            backgroundColor: t.colors.surfaceRaised,
            borderColor: dark ? t.colors.lineStrong : t.colors.line,
          },
        ]}
      >
        <View style={st.row}>
          {state.routes.map((route, index) => {
            const focused = index === state.index;
            const { options } = descriptors[route.key];
            const label = options.title ?? route.name;
            return (
              <AnimatedPressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                testID={options.tabBarButtonTestID}
                style={{ width: itemWidth }}
                onPressIn={() => {
                  pressed.set(index);
                  scale.set(withTiming(0.92, { duration: ms.press, easing: ease.out }));
                }}
                onPressOut={() => scale.set(withTiming(1, { duration: ms.release, easing: ease.out }))}
                onPress={() => {
                  // The tab's native stack pops to its root on `tabPress` when already focused.
                  const event = emitter.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    Haptics.selectionAsync();
                    navigateToTab(route.key);
                  }
                }}
              >
                <Item
                  descriptors={descriptors}
                  routeKey={route.key}
                  index={index}
                  width={itemWidth}
                  color="ink3"
                  active={false}
                  pressed={pressed}
                  scale={scale}
                />
              </AnimatedPressable>
            );
          })}
        </View>
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[st.pill, { width: itemWidth, backgroundColor: t.colors[accent] }, pillStyle]}
        >
          <Animated.View style={[st.clipRow, { width: rowWidth }, counterStyle]}>{items(true)}</Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

function Item({
  descriptors,
  routeKey,
  index,
  width,
  color,
  active,
  pressed,
  scale,
}: {
  descriptors: BottomTabBarProps['descriptors'];
  routeKey: string;
  index: number;
  width: number;
  color: keyof ThemeColors;
  active: boolean;
  pressed: SharedValue<number>;
  scale: SharedValue<number>;
}) {
  const t = useTheme();
  const { options, route } = descriptors[routeKey];
  const badge = options.tabBarBadge;
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: pressed.get() === index ? scale.get() : 1 }],
  }));
  return (
    <Animated.View style={[st.item, { width }, style]}>
      <View>
        {options.tabBarIcon?.({
          focused: active,
          color: t.colors[color],
          size: t.size.icon,
        })}
        {badge !== undefined && (
          <View style={[st.badge, { backgroundColor: t.colors.badge }]}>
            <Text variant="caption" color="onBadge" tabular maxFontSizeMultiplier={1.3} style={st.badgeText}>
              {String(badge)}
            </Text>
          </View>
        )}
      </View>
      <Text variant="tabLabel" color={color} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {options.title ?? route.name}
      </Text>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', alignItems: 'center' },
  bar: { padding: PAD, borderRadius: 999, borderWidth: BORDER },
  row: { flexDirection: 'row' },
  item: {
    minHeight: ITEM,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
  pill: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: 999,
    overflow: 'hidden',
  },
  clipRow: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
  },
  badge: {
    position: 'absolute',
    top: -4,
    left: 14,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, lineHeight: 14 },
});
