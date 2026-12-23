import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { type Ref, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { isScubaTalkError, parseContent } from 'scubatalk-sdk';
import { PostContent } from '@/features/content/PostContent';
import { htmlToMarkdown } from '@/features/settings/account/markdown';
import { idParam } from '@/lib/format';
import { db } from '@/sdk/client';
import { invalidateThread } from '@/sdk/hooks';
import { errorMessage, queryClient } from '@/sdk/query';
import { useCanWrite, useSession } from '@/sdk/session';
import { SEND_TIMEOUT, useSendWait } from '@/lib/useSendWait';
import { storage } from '@/services/storage';
import { makeStyles, useTheme } from '@/theme';
import { Banner, Button, Chip, ease, fadeIn, fadeOut, Icon, type IconName, ms, popIn, Text } from '@/ui';
import { ComposerSheet, type SheetApi } from './ComposerSheet';
import { useSiteDraft } from './drafts';
import {
  link,
  linesPrefixed,
  messageHtml,
  prefixLines,
  type Sel,
  spanAt,
  splitTags,
  unprefixLines,
  unwrap,
  wrap,
} from './markdown';
import { MentionSuggestions } from './mentions';
import { saveEdit } from './saveEdit';
import { usePhotos, photosHtml } from './photos';
import { DEFAULT_MAX_ANSWERS, emptyPoll, type PollDraft, pollProblem, restorePoll, toNewPoll } from './poll';
import { PollFields, ToggleRow } from './PollFields';
import { RecipientsField } from './RecipientsField';
import { noteEngagement } from '@/features/review/review';
import { cs } from './strings';
import { deriveTitle } from './title';

/**
 * `newdm` starts a conversation: recipients (prefilled from `to`, a username) and a title.
 * `edit` edits your post `id` (in thread `thread`): its current contents load as Markdown.
 */
type Mode = 'reply' | 'thread' | 'dm' | 'media' | 'newdm' | 'edit';
/** The SDK call that sends each kind (edits have no wait). */
const SEND_OPERATION: Partial<Record<Mode, string>> = {
  reply: 'threads.reply',
  thread: 'threads.create',
  dm: 'messages.reply',
  newdm: 'messages.start',
  media: 'media.comment',
};

export type ComposerParams = {
  mode?: Mode;
  id: string;
  quote?: string;
  quoteName?: string;
  to?: string;
  thread?: string;
};

/** The `/compose` route (new threads, messages, edits, comments; replies from outside a thread). */
export function ComposerScreen() {
  const p = useLocalSearchParams<ComposerParams>();
  return <Composer params={p} onDone={() => router.back()} />;
}

/**
 * The composer sheet. Markdown in, editor HTML out (the SDK converts). Drafts live on the device
 * first, so nothing is lost if the app dies or the sheet is closed. Replies, messages and comments
 * open at half height over the screen behind; new threads, new messages and edits open full (they
 * have more fields and nothing behind worth reading).
 */
export function Composer({
  params: p,
  inline,
  sheetRef,
  onDone,
}: {
  params: ComposerParams;
  /** Drawn by the thread screen over itself (replies), instead of as a route. */
  inline?: boolean;
  /** Closes the sheet like Cancel (slides away, keeps the draft). */
  sheetRef?: Ref<SheetApi>;
  /** Closed or sent: pop the route, or unmount. */
  onDone: () => void;
}) {
  const t = useTheme();
  const sty = useStyles();
  const reduce = useReducedMotion();
  const write = useCanWrite();
  const mode: Mode = p.mode ?? 'reply';
  const id = idParam(p.id);
  // New-conversation drafts are per prefilled recipient, so a draft to one member doesn't open for another.
  const draftKey = mode === 'newdm' ? `draft.newdm.${p.to ?? ''}` : `draft.${mode}.${id}`;
  const saved = useMemo(
    () =>
      JSON.parse(storage.getString(draftKey) ?? '{}') as {
        title?: string;
        body?: string;
        to?: string[];
        poll?: Partial<PollDraft>;
        openInvite?: boolean;
        locked?: boolean;
      },
    [draftKey],
  );

  const [title, setTitle] = useState(saved.title ?? '');
  // New conversations derive their title from the message unless the member adds a subject.
  const [subjectOn, setSubjectOn] = useState(!!saved.title);
  const [to, setTo] = useState<string[]>(saved.to?.length ? saved.to : p.to ? [p.to] : []);
  const [body, setBody] = useState(saved.body ?? '');
  const [sel, setSel] = useState<Sel>({ start: body.length, end: body.length });
  const [preview, setPreview] = useState(false);
  const [quoteOn, setQuoteOn] = useState(!!p.quote);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: 'navy' | 'warning'; text: string }>();
  const [wait, setWait] = useSendWait(SEND_OPERATION[mode] ?? '');
  const [prefixId, setPrefixId] = useState<number>();
  // New threads: an optional poll (kept in the draft). `pollTried`: show its problems once Post was tapped.
  const [poll, setPoll] = useState<PollDraft | undefined>(() => restorePoll(saved.poll));
  const [pollTried, setPollTried] = useState(false);
  // New conversations: start options, folded away under "Options".
  const [dmOptions, setDmOptions] = useState(!!(saved.openInvite || saved.locked));
  const [openInvite, setOpenInvite] = useState(!!saved.openInvite);
  const [locked, setLocked] = useState(!!saved.locked);
  const [tags, setTags] = useState('');

  const quotePostId = idParam(p.quote);
  const quote = useQuery({
    queryKey: ['quote', quotePostId],
    queryFn: ({ signal }) => db.posts.quote(quotePostId, { signal }),
    enabled: quotePostId > 0,
    staleTime: Infinity,
  });
  // Upload target for photos: the site's reply / new-thread / edit form carries the attachment hash.
  // New-thread forms also list the forum's prefixes; edit forms carry the post's current contents.
  // Conversations load theirs on the first photo only (`usePhotos`): nothing else in them needs it.
  const formKey = ['replyForm', mode, id];
  const loadForm = ({ signal }: { signal?: AbortSignal }) =>
    mode === 'thread'
      ? db.threads.newThreadForm(id, { signal })
      : mode === 'edit'
        ? db.posts.editForm(id, { signal })
        : mode === 'dm'
          ? db.messages.replyForm(id, { signal })
          : mode === 'newdm'
            ? db.messages.startForm({ signal })
            : db.threads.replyForm(id, { signal });
  const form = useQuery({
    queryKey: formKey,
    queryFn: loadForm,
    enabled: (mode === 'reply' || mode === 'thread' || mode === 'edit') && id > 0,
    // An edit always starts from what's on the site now: never seed it from a cached form.
    staleTime: mode === 'edit' ? 0 : 5 * 60_000,
    ...(mode === 'edit' && { gcTime: 0 }),
  });

  // Edit: the post as Markdown. `lossy`: some formatting has no Markdown form and is lost on save.
  const [original, setOriginal] = useState<{ md: string; lossy: boolean }>();
  if (mode === 'edit' && !original && form.isFetchedAfterMount && form.data?.messageHtml !== undefined) {
    const o = htmlToMarkdown(form.data.messageHtml, { siteQuotes: messageHtml });
    setOriginal(o);
    if (!saved.body) {
      setBody(o.md);
      setSel({ start: o.md.length, end: o.md.length });
    }
  }
  const editLoading = mode === 'edit' && !original;
  const editLoadFailed = editLoading && (form.isError || (!!form.data && form.data.messageHtml === undefined));

  // Reply drafts also sync to ScubaBoard (see drafts.ts).
  const { loggedIn } = useSession();
  const siteDraft = useSiteDraft({
    on: mode === 'reply' && loggedIn && id > 0,
    busy,
    threadId: id,
    body,
    setBody: (md) => {
      setBody(md);
      setSel({ start: md.length, end: md.length });
    },
    localEmpty: !saved.body?.trim(),
    form: form.data,
  });

  const photoKit = usePhotos(
    async () => form.data ?? queryClient.fetchQuery({ queryKey: formKey, queryFn: loadForm, staleTime: 5 * 60_000 }),
    (text) => setStatus({ tone: 'warning', text }),
  );
  const photos = photoKit.photos;
  const uploading = photoKit.uploading;

  // Polls only where the forum offers them (a restored draft's poll stays hidden, and unsent, elsewhere).
  const pollsAllowed = mode === 'thread' && !!form.data?.threadTypes?.includes('poll');
  const maxAnswers = form.data?.pollMaxResponses ?? DEFAULT_MAX_ANSWERS;
  const pollIssue = poll && pollsAllowed ? pollProblem(poll, maxAnswers) : undefined;

  const dirty =
    mode === 'edit' ? !!original && body !== original.md : !!(body.trim() || title.trim() || poll?.question.trim());
  useEffect(() => {
    // An unchanged edit isn't a draft: it would shadow the post's real contents next time.
    if (mode !== 'edit' || dirty)
      storage.set(
        draftKey,
        JSON.stringify({
          title,
          body,
          ...(mode === 'newdm' && { to, openInvite, locked }),
          ...(mode === 'thread' && poll && { poll }),
        }),
      );
    else if (original) storage.remove(draftKey);
  }, [draftKey, title, body, to, mode, dirty, original, poll, openInvite, locked]);

  const apply = (e: { text: string; selection: Sel }) => {
    setBody(e.text);
    setSel(e.selection);
  };

  // Bold, italic, quote and list light up when the cursor is inside them; a second tap takes them off.
  const bold = spanAt(body, sel, '**');
  const italic = spanAt(body, sel, '*');
  const quoted = linesPrefixed(body, sel, '> ');
  const listed = linesPrefixed(body, sel, '- ');
  const tools: { icon: IconName; label: string; on?: boolean; run: () => void }[] = [
    {
      icon: 'bold',
      label: cs.bold,
      on: !!bold,
      run: () => apply(bold ? unwrap(body, sel, bold, '**') : wrap(body, sel, '**')),
    },
    {
      icon: 'italic',
      label: cs.italic,
      on: !!italic,
      run: () => apply(italic ? unwrap(body, sel, italic, '*') : wrap(body, sel, '*')),
    },
    { icon: 'link', label: cs.link, run: () => apply(link(body, sel, cs.linkPrompt)) },
    {
      icon: 'quote',
      label: cs.quote,
      on: quoted,
      run: () => apply(quoted ? unprefixLines(body, sel, '> ') : prefixLines(body, sel, '> ')),
    },
    {
      icon: 'list',
      label: cs.list,
      on: listed,
      run: () => apply(listed ? unprefixLines(body, sel, '- ') : prefixLines(body, sel, '- ')),
    },
    { icon: 'mention', label: cs.mention, run: () => apply(wrap(body, sel, '@', '')) },
    ...(mode !== 'media' ? [{ icon: 'photo' as IconName, label: cs.photo, run: () => void photoKit.add() }] : []),
  ];

  const html = () => {
    const q = quoteOn && quote.data ? quote.data : '';
    return q + messageHtml(body) + photosHtml(photos);
  };

  const send = async () => {
    if (mode === 'newdm' && !to.length) return setStatus({ tone: 'warning', text: cs.needRecipient });
    if (mode === 'thread' && !title.trim()) return setStatus({ tone: 'warning', text: cs.needTitle });
    if (!body.trim() && !photos.length) return setStatus({ tone: 'warning', text: cs.empty });
    if (pollIssue) {
      setPollTried(true);
      return setStatus({ tone: 'warning', text: cs.pollInvalid });
    }
    setBusy(true);
    setStatus(undefined);
    // Replies and edits send their form's hash as before; the rest only when they carry photos.
    const attachmentHash =
      photoKit.attachmentHash ?? (mode === 'dm' || mode === 'newdm' ? undefined : form.data?.attachmentHash);
    try {
      let newThread: number | undefined;
      let started: { id: number; n: number; title: string } | undefined;
      if (mode === 'reply') {
        await db.threads.reply(id, html(), { attachmentHash, timeout: SEND_TIMEOUT });
        void invalidateThread(id);
      } else if (mode === 'thread') {
        const r = await db.threads.create(
          id,
          {
            title: title.trim(),
            message: html(),
            attachmentHash,
            prefixId,
            tags: splitTags(tags),
            ...(poll && pollsAllowed && { poll: toNewPoll(poll) }),
          },
          { timeout: SEND_TIMEOUT },
        );
        newThread = r.threadId;
        void queryClient.invalidateQueries({ queryKey: ['forum', id] });
      } else if (mode === 'edit') {
        await saveEdit(id, html(), { attachmentHash, thread: idParam(p.thread) });
      } else if (mode === 'dm') {
        await db.messages.reply(id, html(), { attachmentHash, timeout: SEND_TIMEOUT });
        void queryClient.invalidateQueries({ queryKey: ['conversation', id] });
        // The list shows the latest message and orders by it.
        void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      } else if (mode === 'newdm') {
        const subject = (subjectOn && title.trim()) || deriveTitle(body, cs.chatWith(to));
        const r = await db.messages.start(to, subject, html(), {
          attachmentHash,
          openInvite,
          locked,
          timeout: SEND_TIMEOUT,
        });
        if (r.conversationId > 0) started = { id: r.conversationId, n: to.length + 1, title: subject };
        void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      } else if (mode === 'media') {
        await db.media.comment(id, html(), { timeout: SEND_TIMEOUT });
        void queryClient.invalidateQueries({ queryKey: ['media', id] });
      } else {
        throw new Error(`Unknown composer mode: ${String(mode)}`);
      }
      storage.remove(draftKey);
      // A form whose photos went out isn't reused: the next message gets a fresh attachment hash.
      if (photos.length) queryClient.removeQueries({ queryKey: formKey });
      siteDraft.sent();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (mode === 'reply' || mode === 'thread') noteEngagement('post');
      onDone();
      if (newThread) router.push({ pathname: '/thread/[id]', params: { id: newThread } });
      if (started) router.push({ pathname: '/conversation/[id]', params: started });
    } catch (e) {
      if (isScubaTalkError(e, 'RATE_LIMITED') && e.retryAfter) {
        setWait(Math.ceil(e.retryAfter));
        setStatus({ tone: 'warning', text: cs.flood(Math.ceil(e.retryAfter)) });
      } else if (isScubaTalkError(e) && e.outcome === 'unknown') {
        setStatus({ tone: 'warning', text: mode === 'dm' || mode === 'newdm' ? cs.maybeSent : cs.maybe });
      } else {
        setStatus({ tone: 'warning', text: `${mode === 'edit' ? cs.notSaved : cs.notPosted} ${errorMessage(e)}` });
      }
    } finally {
      setBusy(false);
    }
  };

  const heading =
    mode === 'thread'
      ? cs.newThread
      : mode === 'newdm'
        ? cs.newMessage
        : mode === 'dm'
          ? cs.message
          : mode === 'media'
            ? cs.comment
            : mode === 'edit'
              ? cs.editPost
              : cs.reply;
  const halfSheet = mode === 'reply' || mode === 'dm' || mode === 'media';
  // Inputs follow the in-app text size like `Text` does (the system font size applies on its own).
  const sized = (v: { fontSize: number; lineHeight: number }) => ({
    ...v,
    fontSize: v.fontSize * t.textScale,
    lineHeight: v.lineHeight * t.textScale,
  });
  return (
    <ComposerSheet
      half={halfSheet}
      inline={inline}
      apiRef={sheetRef}
      locked={busy}
      onClosed={onDone}
      header={(sheet) => (
        <View style={sty.top}>
          <Button small variant="plain" title={cs.cancel} onPress={() => sheet.close()} />
          <View style={sty.center}>
            <Text variant="headline" accessibilityRole="header">
              {heading}
            </Text>
            {dirty && (
              <Text variant="caption" color="ink3" style={{ fontWeight: '500' }}>
                {cs.draftSaved}
              </Text>
            )}
          </View>
          <Button
            small
            title={wait > 0 ? cs.wait(wait) : mode === 'thread' ? cs.post : mode === 'edit' ? cs.save : cs.send}
            // An unchanged save would still mark the post edited (and simplify lossy formatting).
            disabled={
              !write.ok ||
              wait > 0 ||
              uploading ||
              editLoading ||
              (mode === 'edit' && !dirty && !photos.length) ||
              // A draft's poll waits for the form to say whether this forum takes polls.
              (mode === 'thread' && !!poll && !form.data)
            }
            loading={busy}
            onPress={send}
          />
        </View>
      )}
    >
      <View style={sty.screen}>
        {!write.ok && (
          <View style={sty.status}>
            <Banner tone="warning" icon="lock" text={write.detail ?? write.reason} />
          </View>
        )}
        {busy && wait > 0 && (
          <View style={sty.status}>
            <Banner icon="time" text={cs.sendsIn(wait)} />
          </View>
        )}
        {!!status && <View style={sty.status}>{<Banner tone={status.tone} icon="time" text={status.text} />}</View>}
        {/* The sheet ends at the keyboard, so this is all visible space. The message box takes what's left
            and scrolls itself, keeping the caret in view natively (no keyboard maths). */}
        <ScrollView style={sty.flex} contentContainerStyle={sty.content} keyboardShouldPersistTaps="handled">
          {mode === 'newdm' && <RecipientsField value={to} onChange={setTo} autoFocus={!to.length} />}
          {mode === 'newdm' && (!subjectOn || !dmOptions) && (
            <View style={sty.subjectRow}>
              {!subjectOn && (
                <Button small variant="plain" icon="add" title={cs.addSubject} onPress={() => setSubjectOn(true)} />
              )}
              {!dmOptions && (
                <Button
                  small
                  variant="plain"
                  icon="settings"
                  title={cs.dmOptions}
                  accessibilityHint={cs.dmOptionsHint}
                  onPress={() => setDmOptions(true)}
                />
              )}
            </View>
          )}
          {mode === 'newdm' && dmOptions && (
            <Animated.View entering={fadeIn}>
              <ToggleRow label={cs.openInvite} value={openInvite} onChange={setOpenInvite} />
              <ToggleRow label={cs.lockedConversation} hint={cs.lockedHint} value={locked} onChange={setLocked} />
            </Animated.View>
          )}
          {(mode === 'thread' || (mode === 'newdm' && subjectOn)) && (
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={mode === 'newdm' ? cs.subjectLabel : cs.titleLabel}
              accessibilityLabel={mode === 'newdm' ? cs.subjectLabel : cs.titleLabel}
              // Focus moves here when the member taps "Add a subject".
              autoFocus={mode === 'newdm' && !saved.title}
              placeholderTextColor={t.colors.ink3}
              style={[sized(t.type.title3), sty.title]}
              maxLength={150}
            />
          )}
          {mode === 'thread' && !!form.data?.prefixes.length && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              // ScrollViews grow by default; in this column that stretched the chips tall.
              style={sty.prefixBar}
              contentContainerStyle={sty.prefixes}
              accessibilityLabel={cs.prefix}
            >
              {form.data.prefixes.map((x) => (
                <Chip
                  key={x.id}
                  label={x.title}
                  selected={prefixId === x.id}
                  onPress={() => setPrefixId((v) => (v === x.id ? undefined : x.id))}
                />
              ))}
            </ScrollView>
          )}
          {mode === 'thread' && (
            <TextInput
              value={tags}
              onChangeText={setTags}
              placeholder={cs.tagsPlaceholder}
              accessibilityLabel={cs.tags}
              accessibilityHint={cs.tagsHint}
              placeholderTextColor={t.colors.ink3}
              autoCapitalize="none"
              style={[sized(t.type.subhead), sty.title]}
            />
          )}
          {pollsAllowed &&
            (poll ? (
              <PollFields
                poll={poll}
                onChange={setPoll}
                onRemove={() => {
                  setPoll(undefined);
                  setPollTried(false);
                }}
                maxAnswers={maxAnswers}
                problem={pollTried ? pollIssue : undefined}
              />
            ) : (
              <View style={sty.subjectRow}>
                <Button small variant="plain" icon="add" title={cs.addPoll} onPress={() => setPoll(emptyPoll())} />
              </View>
            ))}
          {mode === 'edit' && !!original?.lossy && <Banner tone="warning" icon="error" text={cs.lossy} />}
          {quoteOn && (
            <View style={sty.quote}>
              <Icon name="quote" size={14} color="ink2" />
              <Text variant="footnote" weight="600" color="ink2" style={sty.flex}>
                {cs.quoting(p.quoteName || 'a post')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={cs.removeQuote}
                hitSlop={10}
                onPress={() => setQuoteOn(false)}
              >
                <Icon name="close" size={14} color="ink2" />
              </Pressable>
            </View>
          )}
          {editLoadFailed ? (
            <Banner
              tone="warning"
              icon="error"
              text={form.error ? `${cs.editLoadFailed} ${errorMessage(form.error)}` : cs.editLoadFailed}
              action={cs.retry}
              onAction={() => void form.refetch()}
            />
          ) : editLoading ? (
            <ActivityIndicator color={t.colors.ink3} accessibilityLabel={cs.editLoading} />
          ) : preview ? (
            <PostContent blocks={parseContent((quoteOn && quote.data ? quote.data : '') + messageHtml(body))} />
          ) : (
            <TextInput
              value={body}
              onChangeText={setBody}
              selection={sel}
              onSelectionChange={(e) => setSel(e.nativeEvent.selection)}
              placeholder={cs.placeholder}
              accessibilityLabel={cs.bodyLabel}
              placeholderTextColor={t.colors.ink3}
              multiline
              autoFocus={mode !== 'newdm' || to.length > 0}
              textAlignVertical="top"
              style={[sized(t.type.body), sty.body, { minHeight: t.type.body.lineHeight * t.textScale * 3 }]}
            />
          )}
          {photos.length > 0 && (
            <View style={sty.photos}>
              {photos.map((x) => (
                // Added and removed one at a time: each settles in, fades out, and the rest slide to close the gap.
                <Animated.View key={x.id} entering={popIn(reduce)} exiting={fadeOut} layout={chipReflow}>
                  <Chip icon="photo" label={x.filename} removable onPress={() => void photoKit.remove(x)} />
                </Animated.View>
              ))}
            </View>
          )}
          {uploading && (
            <Text variant="footnote" color="ink2">
              {cs.uploading}
            </Text>
          )}
        </ScrollView>
        {/* In flow at the sheet's bottom edge, which is the keyboard's top edge while it's up. */}
        <View>
          {!preview && <MentionSuggestions text={body} sel={sel} onPick={apply} />}
          <View style={sty.toolbar} accessibilityRole="toolbar">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              contentContainerStyle={sty.tools}
            >
              {tools.map((x) => (
                <Pressable
                  key={x.label}
                  accessibilityRole="button"
                  accessibilityLabel={x.label}
                  accessibilityState={{ disabled: preview, ...(x.on !== undefined && { selected: x.on }) }}
                  disabled={preview}
                  onPress={() => x.run()}
                  style={({ pressed }) => [
                    sty.tool,
                    (pressed || (x.on && !preview)) && { backgroundColor: t.colors.fill },
                  ]}
                >
                  <Icon name={x.icon} size={20} color={preview ? 'iconMuted' : 'ink'} />
                </Pressable>
              ))}
            </ScrollView>
            <Button
              small
              variant="tonal"
              icon={preview ? 'edit' : 'preview'}
              title={preview ? cs.edit : cs.preview}
              onPress={() => setPreview((v) => !v)}
            />
          </View>
        </View>
      </View>
    </ComposerSheet>
  );
}

const chipReflow = LinearTransition.duration(ms.enter).easing(ease.inOut);

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.surface },
  flex: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: t.space.s,
    paddingBottom: t.space.s,
  },
  center: { flex: 1, alignItems: 'center' },
  status: { paddingHorizontal: t.space.l, paddingBottom: t.space.s },
  content: { padding: t.space.l, gap: t.space.m, flexGrow: 1 },
  title: { color: t.colors.ink, borderBottomWidth: 1, borderBottomColor: t.colors.line, paddingBottom: t.space.s },
  prefixBar: { flexGrow: 0 },
  prefixes: { gap: t.space.s },
  subjectRow: { flexDirection: 'row', marginTop: -t.space.s },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
  quote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    backgroundColor: t.colors.fill,
    borderRadius: t.radius.quote,
    padding: t.space.m,
  },
  body: { color: t.colors.ink, flex: 1, padding: 0 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    paddingHorizontal: t.space.s,
    paddingVertical: t.space.s,
    borderTopWidth: 1,
    borderTopColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  tools: { gap: t.space.xs },
  tool: {
    width: t.size.touchMin,
    height: t.size.touchMin,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
