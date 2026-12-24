import { useEffect, useRef } from 'react';
import { StyleSheet, TextInput, type TextInputInstance, View } from 'react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

/**
 * Six code boxes under one see-through field. The field covers them, so the system handles the tap, long-press Paste
 * and one-time-code autofill. Focusing it from a tap handler isn't enough: when the field loses focus while the screen
 * slides in (iOS's "Save Password?" takes it), React Native still counts it as focused and ignores the call.
 */
export function CodeInput({
  value,
  onChange,
  label,
  length = 6,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  length?: number;
}) {
  const t = useTheme();
  const ref = useRef<TextInputInstance>(null);
  // Not autoFocus: right after login the keyboard closes with the screen before, and takes this field's focus with it.
  useEffect(() => {
    const timer = setTimeout(() => ref.current?.focus(), 600);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View>
      <View
        style={[styles.row, { gap: t.space.s }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {Array.from({ length }, (_, i) => {
          const active = i === Math.min(value.length, length - 1);
          return (
            <View
              key={i}
              style={[
                styles.box,
                {
                  borderRadius: t.radius.input,
                  backgroundColor: t.colors.surface,
                  borderColor: active ? t.colors.harbour : t.colors.controlStroke,
                  borderWidth: active ? 2 : 1,
                },
              ]}
            >
              <Text variant="title2" tabular>
                {value[i] ?? ''}
              </Text>
            </View>
          );
        })}
      </View>
      {/* No maxLength: it would cut a pasted "123 456" before the space is removed. */}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        accessibilityLabel={label}
        style={styles.field}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Nearly clear, not opacity 0: iOS sends no touches to a fully transparent view. And not `caretHidden` or a transparent
  // text colour: with the first Android never offers Paste, and it ignores the second.
  field: { ...StyleSheet.absoluteFill, opacity: 0.02 },
  row: { flexDirection: 'row' },
  box: { flex: 1, aspectRatio: 0.85, alignItems: 'center', justifyContent: 'center' },
});
