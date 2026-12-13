import { useMemo, useRef, useState } from 'react';
import { Platform, TextInput, useWindowDimensions, View } from 'react-native';
import { parseContent, type Post, toPlainText } from 'scubatalk-client';
import { storage } from '@/services/storage';
import { st as strings } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { BottomSheet, Button, Text } from '@/ui';
import { quoteBBCode, replyDraftKey, withQuote } from './quote';

type Props = {
  post: Post | null;
  threadId: number;
  onClose: () => void;
  /** Opens the reply composer (once this sheet has closed), quoting a whole post if given. */
  onReply: (quote?: { quote: number; quoteName: string }) => void;
};

/**
 * Quote part of a post. React Native text can't add "Quote" to the system selection menu, so the post's
 * text opens here, read-only and selectable: select some words, tap Quote, and the composer opens with
 * them quoted (attributed and linked to the post, as on the site).
 *
 * The quote goes through the composer's own reply draft (`draft.reply.<thread>`), appended to anything
 * already there; the composer opens fresh and reads it.
 */
export function QuoteSheet({ post, threadId, onClose, onReply }: Props) {
  const t = useTheme();
  const sty = useStyles();
  const { height } = useWindowDimensions();
  // Keep the last post so the sheet's content stays put while it slides away.
  const [shown, setShown] = useState(post);
  const [sel, setSel] = useState({ start: 0, end: 0 });
  if (post && post !== shown) {
    setShown(post);
    setSel({ start: 0, end: 0 });
  }
  const text = useMemo(() => (shown ? toPlainText(parseContent(shown.html)).trim() : ''), [shown]);
  const picked = text.slice(Math.min(sel.start, sel.end), Math.max(sel.start, sel.end)).trim();
  // Where to go once the sheet has closed: navigating from inside a closing modal is torn down with it.
  const next = useRef<(() => void) | null>(null);
  const go = (run: () => void) => {
    next.current = run;
    onClose();
  };

  return (
    <BottomSheet
      visible={!!post}
      onClose={onClose}
      onClosed={() => {
        const run = next.current;
        next.current = null;
        run?.();
      }}
    >
      <Text variant="headline" accessibilityRole="header" style={sty.title}>
        {strings.thread.quotePart}
      </Text>
      <Text variant="footnote" color="ink2" style={sty.title}>
        {strings.thread.quoteHint}
      </Text>
      <TextInput
        value={text}
        multiline
        scrollEnabled
        // iOS: a non-editable text view still selects. Android disables selection when not editable, so it
        // stays editable with no keyboard, and the controlled value undoes any change.
        editable={Platform.OS === 'ios' ? false : true}
        showSoftInputOnFocus={false}
        onChangeText={() => {}}
        onSelectionChange={(e) => setSel(e.nativeEvent.selection)}
        selectionColor={t.colors.link}
        accessibilityLabel={strings.thread.quoteHint}
        style={[sty.text, { maxHeight: height * 0.45 }]}
      />
      <View style={sty.buttons}>
        <Button
          block
          title={strings.thread.quoteSelection}
          disabled={!picked}
          onPress={() =>
            shown &&
            go(() => {
              const key = replyDraftKey(threadId);
              storage.set(key, withQuote(storage.getString(key), quoteBBCode(shown, picked)));
              onReply();
            })
          }
        />
        <Button
          block
          variant="plain"
          title={strings.thread.quoteAll}
          onPress={() => shown && go(() => onReply({ quote: shown.id, quoteName: shown.author.name }))}
        />
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  title: { paddingHorizontal: t.space.s, paddingBottom: t.space.s },
  text: {
    ...t.type.body,
    color: t.colors.ink,
    backgroundColor: t.colors.fill,
    borderRadius: t.radius.input,
    padding: t.space.m,
    textAlignVertical: 'top',
  },
  buttons: { gap: t.space.s, paddingTop: t.space.m },
}));
