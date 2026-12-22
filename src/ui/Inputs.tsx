import * as Haptics from 'expo-haptics';
import { type Ref, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
} from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { Icon } from './Icon';
import { AnimatedPressable, ease, ms, usePressScale } from './motion';
import { Text } from './Text';

export type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
  /** Password field with a show/hide button. */
  secret?: boolean;
  ref?: Ref<TextInputInstance>;
};

/** Labelled text field (radius 16, `fill`). The label stays visible above the field. */
export function TextField({ label, error, secret, style, ...rest }: TextFieldProps) {
  const t = useTheme();
  const [shown, setShown] = useState(false);
  return (
    <View style={{ gap: t.space.xs }}>
      <Text variant="footnote" weight="600" color="ink2" nativeID={`label-${label}`}>
        {label}
      </Text>
      <View
        style={[
          styles.field,
          {
            backgroundColor: t.colors.fill,
            borderRadius: t.radius.input,
            minHeight: t.size.buttonHeight,
            paddingHorizontal: t.space.l,
            borderColor: error ? t.colors.actionText : 'transparent',
          },
        ]}
      >
        <TextInput
          accessibilityLabel={label}
          accessibilityLabelledBy={`label-${label}`}
          placeholderTextColor={t.colors.ink3}
          selectionColor={t.colors.harbour}
          secureTextEntry={secret && !shown}
          style={[t.type.bodyUI, { color: t.colors.ink, flex: 1, paddingVertical: t.space.m }, style]}
          {...rest}
        />
        {secret && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Hide password' : 'Show password'}
            hitSlop={10}
            onPress={() => setShown((s) => !s)}
          >
            <Icon name="preview" filled={shown} color="ink2" size={20} />
          </Pressable>
        )}
      </View>
      {!!error && (
        <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );
}

/** Where each set of tabs last had its pill, so a remounted copy (the Feed's list remounts per tab) slides on from there. */
const lastPill = new Map<string, Seg>();
type Seg = { x: number; w: number };

/**
 * Segmented tabs (Unread · Watched · All new · Media). Each segment is as wide as its label and the
 * row grows to fill, so short labels leave room for long ones; labels never truncate. When the labels
 * can't fit at all (large text), the row scrolls sideways and keeps the selected tab in view. One pill
 * slides behind the selected tab (translate and width); under Reduce Motion it jumps and fades in.
 */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const t = useTheme();
  const reduce = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const xs = useRef(new Map<T, Seg>());
  const [room, setRoom] = useState(0);
  const [needed, setNeeded] = useState(0);
  const overflow = room > 0 && needed > room + 1;
  const id = options.map((o) => o.value).join('|');
  // Start where this set's pill last was, so a remount shows no empty frame before its first layout.
  const x = useSharedValue(lastPill.get(id)?.x ?? 0);
  const w = useSharedValue(lastPill.get(id)?.w ?? 0);
  const fade = useSharedValue(lastPill.has(id) ? 1 : 0);
  const placed = useRef(false);
  /** Move the pill to `seg`; `changed`: the selection changed (Reduce Motion fades it in there). */
  const place = (seg: Seg, changed: boolean) => {
    const from = placed.current ? undefined : lastPill.get(id);
    lastPill.set(id, seg);
    const cfg = { duration: ms.enter, easing: ease.out, reduceMotion: ReduceMotion.System };
    if (!placed.current) {
      placed.current = true;
      // A remount after a tab change slides on from the old tab; a first show just appears.
      x.set(from?.x ?? seg.x);
      w.set(from?.w ?? seg.w);
      changed = !!from && from.x !== seg.x;
      if (!changed) fade.set(1);
    }
    x.set(withTiming(seg.x, cfg));
    w.set(withTiming(seg.w, cfg));
    if (changed)
      fade.set(
        reduce
          ? withSequence(
              withTiming(0, { duration: 0 }),
              withTiming(1, { duration: ms.enter, easing: ease.out, reduceMotion: ReduceMotion.Never }),
            )
          : 1,
      );
  };
  const pill = useAnimatedStyle(() => ({ opacity: fade.get(), width: w.get(), transform: [{ translateX: x.get() }] }));
  // Keep the selected tab in view when the row scrolls (on first show, and after a change).
  useEffect(() => {
    const seg = xs.current.get(value);
    if (overflow && seg) scroll.current?.scrollTo({ x: Math.max(0, seg.x - (room - seg.w) / 2), animated: true });
  }, [overflow, value, room]);
  // A tap moves the pill now; the new label's weight may resize the segment, and its layout retargets it.
  const shown = useRef(value);
  useEffect(() => {
    const seg = xs.current.get(value);
    if (value === shown.current || !seg) return;
    shown.current = value;
    place(seg, true);
  });
  return (
    <ScrollView
      ref={scroll}
      testID="segmented-tabs"
      horizontal
      scrollEnabled={overflow}
      showsHorizontalScrollIndicator={false}
      onLayout={(e) => setRoom(e.nativeEvent.layout.width)}
      onContentSizeChange={(cw) => setNeeded(cw)}
      style={{ flexGrow: 0, backgroundColor: t.colors.fill, borderRadius: 999 }}
      contentContainerStyle={[styles.track, { padding: t.space.xs }]}
    >
      <View accessibilityRole="tablist" style={styles.row}>
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.pill, { backgroundColor: t.colors.surfaceRaised }, t.elevation.control, pill]}
        />
        {options.map((o) => (
          <Segment
            key={o.value}
            label={o.label}
            on={o.value === value}
            onLayout={(seg) => {
              xs.current.set(o.value, seg);
              if (o.value === value) place(seg, false);
            }}
            onPress={() => {
              if (o.value !== value) Haptics.selectionAsync();
              onChange(o.value);
            }}
          />
        ))}
      </View>
    </ScrollView>
  );
}

function Segment({
  label,
  on,
  onLayout,
  onPress,
}: {
  label: string;
  on: boolean;
  onLayout: (seg: Seg) => void;
  onPress: () => void;
}) {
  const t = useTheme();
  const press = usePressScale(0.96);
  return (
    <AnimatedPressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      onLayout={(e) => onLayout({ x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width })}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.segment,
        { minHeight: t.size.buttonHeightSmall, borderRadius: 999, paddingHorizontal: t.space.m },
        press.style,
      ]}
    >
      <Text variant="subhead" weight={on ? '700' : '500'} color={on ? 'ink' : 'ink2'} numberOfLines={1}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, gap: 8 },
  // Fills the control when the labels fit; wider than it (and scrolling) when they don't.
  track: { flexGrow: 1 },
  row: { flexGrow: 1, flexDirection: 'row' },
  // As wide as the label (never narrower: no truncation), sharing any spare room.
  segment: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto', alignItems: 'center', justifyContent: 'center' },
  pill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 999 },
});
