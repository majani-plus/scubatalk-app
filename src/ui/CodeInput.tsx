import { useRef } from 'react';
import { Pressable, StyleSheet, TextInput, type TextInputInstance, View } from 'react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';

/** Six code boxes backed by one hidden field, so paste and one-time-code autofill work. */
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
  return (
    <Pressable onPress={() => ref.current?.focus()} accessible={false}>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus
        maxLength={length}
        accessibilityLabel={label}
        style={styles.hidden}
      />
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  row: { flexDirection: 'row' },
  box: { flex: 1, aspectRatio: 0.85, alignItems: 'center', justifyContent: 'center' },
});
