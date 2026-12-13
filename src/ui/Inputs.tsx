import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { useTheme } from '@/theme';
import { Icon } from './Icon';
import { Text } from './Text';

export type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
  /** Password field with a show/hide button. */
  secret?: boolean;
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

/** Segmented tabs (Unread · Watched · All new · Media). */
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
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.track, { backgroundColor: t.colors.fill, borderRadius: 999, padding: t.space.xs }]}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (!on) Haptics.selectionAsync();
              onChange(o.value);
            }}
            style={[
              styles.segment,
              { minHeight: t.size.buttonHeightSmall, borderRadius: 999 },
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
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, gap: 8 },
  track: { flexDirection: 'row' },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
