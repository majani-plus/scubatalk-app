import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { LinearTransition, useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { storage } from '@/services/storage';
import { makeStyles, useTheme } from '@/theme';
import type { UploadedAttachment } from 'scubatalk-client';
import { Chip, ease, fadeOut, Icon, ms, popIn, Text } from '@/ui';
import { sMessages as s } from './strings';

/**
 * The conversation's unsent text, kept as the composer's draft (`draft.dm.<id>`) so it survives leaving
 * the screen or a failed send.
 */
export function useDmDraft(id: number) {
  const key = `draft.dm.${id}`;
  const [text, setText] = useState(() => {
    try {
      return (JSON.parse(storage.getString(key) ?? '{}') as { body?: string }).body ?? '';
    } catch {
      return '';
    }
  });
  useEffect(() => {
    if (text.trim()) storage.set(key, JSON.stringify({ body: text }));
    else storage.remove(key);
  }, [key, text]);
  return [text, setText] as const;
}

/**
 * The chat bar under a conversation: a field that grows to about five lines and a send button.
 * Plain Markdown (bold, links…) still works. `wait`: seconds left of the site's flood limit;
 * `error`: why the last send failed (its text is back in the field).
 */
export function InlineComposer({
  text,
  onChangeText,
  wait,
  error,
  onSend,
  photos,
  uploading,
  onAddPhoto,
  onRemovePhoto,
}: {
  text: string;
  onChangeText: (text: string) => void;
  wait: number;
  error?: string;
  onSend: () => void;
  /** Photos uploaded for the next message, shown as chips above the field. */
  photos: readonly UploadedAttachment[];
  uploading: boolean;
  onAddPhoto: () => void;
  onRemovePhoto: (a: UploadedAttachment) => void;
}) {
  const reduce = useReducedMotion();
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { progress } = useReanimatedKeyboardAnimation();

  // The home-indicator inset is under the keyboard while it's up, so the bar drops it as the keyboard rises.
  const pad = useAnimatedStyle(() => ({ paddingBottom: t.space.s + insets.bottom * (1 - progress.get()) }));
  const can = (!!text.trim() || photos.length > 0) && wait <= 0 && !uploading;

  return (
    <Animated.View style={[st.wrap, pad]}>
      {!!error && (
        <Text variant="footnote" color="ink2" accessibilityLiveRegion="polite" style={st.error}>
          {error}
        </Text>
      )}
      {(photos.length > 0 || uploading) && (
        <View style={st.photos}>
          {photos.map((x) => (
            <Animated.View key={x.id} entering={popIn(reduce)} exiting={fadeOut} layout={reflow}>
              <Chip
                icon="photo"
                label={x.filename}
                truncate
                removable
                accessibilityLabel={s.removePhoto(x.filename)}
                onPress={() => onRemovePhoto(x)}
              />
            </Animated.View>
          ))}
          {uploading && (
            <Text variant="footnote" color="ink2" accessibilityLiveRegion="polite">
              {s.uploadingPhoto}
            </Text>
          )}
        </View>
      )}
      <View style={st.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.addPhoto}
          accessibilityState={{ disabled: uploading }}
          disabled={uploading}
          hitSlop={4}
          onPress={onAddPhoto}
          style={({ pressed }) => [st.attach, pressed && st.sendPressed]}
        >
          <Icon name="photo" size={22} color={uploading ? 'iconMuted' : 'ink2'} />
        </Pressable>
        <TextInput
          value={text}
          onChangeText={onChangeText}
          placeholder={s.field}
          accessibilityLabel={s.field}
          placeholderTextColor={t.colors.ink3}
          multiline
          style={[t.type.bodyUI, st.field]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={wait > 0 ? s.sendWait(wait) : s.send}
          accessibilityState={{ disabled: !can }}
          disabled={!can}
          hitSlop={4}
          onPress={onSend}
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
      </View>
    </Animated.View>
  );
}

const reflow = LinearTransition.duration(ms.enter).easing(ease.inOut);

const useStyles = makeStyles((t) => ({
  wrap: {
    paddingHorizontal: t.space.m,
    paddingTop: t.space.s,
    gap: t.space.xs,
    backgroundColor: t.colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.line,
  },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: t.space.s },
  error: { paddingHorizontal: t.space.s },
  field: {
    flex: 1,
    minHeight: t.size.touchMin,
    // About five lines, then it scrolls.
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
  attach: { width: t.size.touchMin, height: t.size.touchMin, alignItems: 'center', justifyContent: 'center' },
  photos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s },
  sendPressed: { opacity: 0.7 },
}));
