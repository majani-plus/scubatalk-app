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
import { useTheme } from '@/theme';
import { Icon } from './Icon';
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

/**
 * Segmented tabs (Unread · Watched · All new · Media). Each segment is as wide as its label and the
 * row grows to fill, so short labels leave room for long ones; labels never truncate. When the labels
 * can't fit at all (large text), the row scrolls sideways and keeps the selected tab in view.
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
  const scroll = useRef<ScrollViewInstance>(null);
  const xs = useRef(new Map<T, { x: number; w: number }>());
  const [room, setRoom] = useState(0);
  const [needed, setNeeded] = useState(0);
  const overflow = room > 0 && needed > room + 1;
  // Keep the selected tab in view when the row scrolls (on first show, and after a change).
  useEffect(() => {
    const seg = xs.current.get(value);
    if (overflow && seg) scroll.current?.scrollTo({ x: Math.max(0, seg.x - (room - seg.w) / 2), animated: true });
  }, [overflow, value, room]);
  return (
    <ScrollView
      ref={scroll}
      testID="segmented-tabs"
      horizontal
      scrollEnabled={overflow}
      showsHorizontalScrollIndicator={false}
      onLayout={(e) => setRoom(e.nativeEvent.layout.width)}
      onContentSizeChange={(w) => setNeeded(w)}
      style={{ flexGrow: 0, backgroundColor: t.colors.fill, borderRadius: 999 }}
      contentContainerStyle={[styles.track, { padding: t.space.xs }]}
    >
      <View accessibilityRole="tablist" style={styles.row}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onLayout={(e) => {
                const { x, width } = e.nativeEvent.layout;
                xs.current.set(o.value, { x, w: width });
              }}
              onPress={() => {
                if (!on) Haptics.selectionAsync();
                onChange(o.value);
              }}
              style={[
                styles.segment,
                { minHeight: t.size.buttonHeightSmall, borderRadius: 999, paddingHorizontal: t.space.m },
                on && [{ backgroundColor: t.colors.surfaceRaised }, t.elevation.control],
              ]}
            >
              <Text variant="subhead" weight={on ? '700' : '500'} color={on ? 'ink' : 'ink2'} numberOfLines={1}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, gap: 8 },
  // Fills the control when the labels fit; wider than it (and scrolling) when they don't.
  track: { flexGrow: 1 },
  row: { flexGrow: 1, flexDirection: 'row' },
  // As wide as the label (never narrower: no truncation), sharing any spare room.
  segment: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto', alignItems: 'center', justifyContent: 'center' },
});
