import { Pressable, TextInput, type TextInputInstance, View } from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ReactNode, useRef, useState } from 'react';
import { makeStyles, type Theme, useTheme } from '@/theme';
import { Icon, Text } from '@/ui';
import type { Sel } from './markdown';
import { MentionSuggestions } from './mentions';

/** The raised pill every "write something" control sits in: a thread's reply bar, messages and the chat room. */
export const barLook = (t: Theme) =>
  ({
    bar: {
      flexDirection: 'row',
      gap: t.space.s,
      padding: t.space.xs,
      // Half the height of one line, so it's a pill that keeps its corners as the text grows.
      borderRadius: t.size.buttonHeight / 2 + t.space.xs,
      backgroundColor: t.colors.surfaceRaised,
      ...t.elevation.floating,
    },
    field: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.s,
      backgroundColor: t.colors.fill,
      borderRadius: t.size.buttonHeight / 2,
      paddingHorizontal: t.space.l,
      minHeight: t.size.buttonHeight,
    },
  }) as const;

/**
 * Typing in place, for messages and the chat room: the same pill as a thread's reply bar, with a field that grows to
 * about five lines, member suggestions for `@name` and a send button. `wait`: seconds left of the site's wait between messages, counted in the button.
 */
export function MessageBar({
  value,
  onChangeText,
  placeholder,
  sendLabel,
  canSend,
  wait,
  onSend,
  onAddPhoto,
  addPhotoLabel,
  uploading = false,
  children,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  sendLabel: string;
  canSend: boolean;
  wait: number;
  onSend: () => void;
  onAddPhoto?: () => void;
  addPhotoLabel?: string;
  uploading?: boolean;
  /** Above the pill: a status line, photos. */
  children?: ReactNode;
}) {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { progress } = useReanimatedKeyboardAnimation();
  // The home-indicator inset is under the keyboard while it's up, so the bar drops it as the keyboard rises.
  const pad = useAnimatedStyle(() => ({ paddingBottom: t.space.s + insets.bottom * (1 - progress.get()) }));
  const can = canSend && wait <= 0;
  const input = useRef<TextInputInstance>(null);
  const [sel, setSel] = useState<Sel>({ start: value.length, end: value.length });
  return (
    <Animated.View style={[st.wrap, pad]}>
      {children}
      <MentionSuggestions
        text={value}
        sel={sel}
        style={st.mentions}
        onPick={(e) => {
          onChangeText(e.text);
          setSel(e.selection);
          // Once the field has the new text.
          requestAnimationFrame(() => input.current?.setSelection(e.selection.start, e.selection.end));
        }}
      />
      <View style={st.bar}>
        <View style={st.field}>
          {onAddPhoto && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={addPhotoLabel}
              accessibilityState={{ disabled: uploading }}
              disabled={uploading}
              onPress={onAddPhoto}
              style={({ pressed }) => [st.attach, pressed && st.pressed]}
            >
              <Icon name="photo" size={20} color={uploading ? 'iconMuted' : 'ink3'} />
            </Pressable>
          )}
          <TextInput
            ref={input}
            value={value}
            onSelectionChange={(e) => setSel(e.nativeEvent.selection)}
            onChangeText={onChangeText}
            placeholder={placeholder}
            accessibilityLabel={placeholder}
            placeholderTextColor={t.colors.ink3}
            multiline
            style={[t.type.bodyUI, st.input, !onAddPhoto && st.inputAlone, !value && st.empty]}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={sendLabel}
          accessibilityState={{ disabled: !can }}
          disabled={!can}
          onPress={onSend}
          style={({ pressed }) => [st.send, !can && st.sendOff, pressed && st.pressed]}
        >
          {wait > 0 ? (
            <Text variant="footnote" weight="700" color="onHarbour" tabular>
              {wait}
            </Text>
          ) : (
            <Icon name="up" size={20} color="onHarbour" />
          )}
        </Pressable>
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => {
  const look = barLook(t);
  const line = t.type.bodyUI.lineHeight;
  return {
    wrap: { paddingHorizontal: t.space.l, paddingTop: t.space.xs, gap: t.space.xs },
    bar: { ...look.bar, alignItems: 'flex-end' },
    mentions: { borderTopWidth: 0, borderRadius: t.radius.card, overflow: 'hidden' },
    field: { ...look.field, alignItems: 'flex-end', gap: 0, paddingHorizontal: 0 },
    attach: { width: t.size.buttonHeight, height: t.size.buttonHeight, alignItems: 'center', justifyContent: 'center' },
    input: {
      flex: 1,
      minHeight: t.size.buttonHeight,
      // About five lines, then it scrolls.
      maxHeight: line * 5 + (t.size.buttonHeight - line),
      paddingTop: (t.size.buttonHeight - line) / 2,
      paddingBottom: (t.size.buttonHeight - line) / 2,
      paddingLeft: 0,
      paddingRight: t.space.l,
      color: t.colors.ink,
    },
    inputAlone: { paddingLeft: t.space.l },
    // iOS keeps the old height when a long text is cleared after sending.
    empty: { height: t.size.buttonHeight },
    send: {
      width: t.size.buttonHeight,
      height: t.size.buttonHeight,
      borderRadius: t.size.buttonHeight / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.harbour,
    },
    sendOff: { opacity: 0.4 },
    pressed: { opacity: 0.7 },
  };
});
