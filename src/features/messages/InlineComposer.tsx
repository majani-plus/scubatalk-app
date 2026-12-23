import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import type { UploadedAttachment } from 'scubatalk-sdk';
import { MessageBar } from '@/features/composer/MessageBar';
import { storage } from '@/services/storage';
import { makeStyles } from '@/theme';
import { Chip, ease, fadeOut, ms, popIn, Text } from '@/ui';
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
 * The bar under a conversation (MessageBar), with photos for the next message.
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
  const st = useStyles();
  return (
    <MessageBar
      value={text}
      onChangeText={onChangeText}
      placeholder={s.field}
      sendLabel={wait > 0 ? s.sendWait(wait) : s.send}
      canSend={(!!text.trim() || photos.length > 0) && !uploading}
      wait={wait}
      onSend={onSend}
      onAddPhoto={onAddPhoto}
      addPhotoLabel={s.addPhoto}
      uploading={uploading}
    >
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
    </MessageBar>
  );
}

const reflow = LinearTransition.duration(ms.enter).easing(ease.inOut);

const useStyles = makeStyles((t) => ({
  error: { paddingHorizontal: t.space.l },
  photos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s },
}));
