import { useState } from 'react';
import { Pressable, StyleSheet, TextInput } from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { guardWrite } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { Icon, Text } from '@/ui';
import { sChat as s } from './strings';

/**
 * The chat bar: a field that grows to about five lines and a send button (same look as the DM bar).
 * Plain Markdown works. `wait`: seconds left of the site's flood limit.
 */
export function ChatComposer({ wait, onSend }: { wait: number; onSend: (text: string) => void }) {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { progress } = useReanimatedKeyboardAnimation();
  const [text, setText] = useState('');
  // The home-indicator inset is under the keyboard while it's up, so the bar drops it as the keyboard rises.
  const pad = useAnimatedStyle(() => ({ paddingBottom: t.space.s + insets.bottom * (1 - progress.get()) }));
  const can = !!text.trim() && wait <= 0;
  const send = () => {
    if (!can || !guardWrite()) return;
    onSend(text.trim());
    setText('');
  };

  return (
    <Animated.View style={[st.bar, pad]}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={s.field}
        accessibilityLabel={s.field}
        placeholderTextColor={t.colors.ink3}
        multiline
        style={[t.type.bodyUI, st.field]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={wait > 0 ? s.sendWait(wait) : s.sendMessage}
        accessibilityState={{ disabled: !can }}
        disabled={!can}
        hitSlop={4}
        onPress={send}
        style={({ pressed }) => [st.send, !can && st.sendOff, pressed && st.sendPressed]}
      >
        {wait > 0 ? (
          <Text variant="footnote" weight="700" color="onHarbour" tabular>
            {wait}
          </Text>
        ) : (
          <Icon name="up" size={20} color="onHarbour" />
        )}
      </Pressable>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: t.space.s,
    paddingHorizontal: t.space.m,
    paddingTop: t.space.s,
    backgroundColor: t.colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.line,
  },
  field: {
    flex: 1,
    minHeight: t.size.touchMin,
    maxHeight: t.type.bodyUI.lineHeight * 5 + t.space.m * 2,
    borderRadius: t.radius.input,
    borderWidth: 1,
    borderColor: t.colors.controlStroke,
    paddingHorizontal: t.space.l,
    paddingTop: t.space.m,
    paddingBottom: t.space.m,
    color: t.colors.ink,
  },
  send: {
    width: t.size.touchMin,
    height: t.size.touchMin,
    borderRadius: t.size.touchMin / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.harbour,
  },
  sendOff: { opacity: 0.4 },
  sendPressed: { opacity: 0.7 },
}));
