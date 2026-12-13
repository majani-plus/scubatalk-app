import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ToggleRow } from '@/features/composer/PollFields';
import { RecipientsField } from '@/features/composer/RecipientsField';
import { idParam } from '@/lib/format';
import { db } from '@/sdk/client';
import { errorMessage, queryClient } from '@/sdk/query';
import { useCanWrite } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { Banner, Button, Text, TextField } from '@/ui';
import { sMessages as s } from './strings';

/** The conversation's edit form as it stands on the site (title, open invite, locked). Fresh each time. */
function useConversationEditForm(id: number, on: boolean) {
  return useQuery({
    queryKey: ['conversationEditForm', id],
    enabled: on && id > 0,
    staleTime: 0,
    gcTime: 0,
    queryFn: ({ signal }) => db.messages.editForm(id, { signal }),
  });
}

const refresh = (id: number) => {
  void queryClient.invalidateQueries({ queryKey: ['conversation', id] });
  void queryClient.invalidateQueries({ queryKey: ['conversations'] });
};

/**
 * `/conversation-edit?id=&mode=invite`: add members (`canInvite`).
 * `/conversation-edit?id=&mode=edit`: title, open invite, locked (`canEdit`).
 */
export function EditConversationScreen() {
  const t = useTheme();
  const sty = useStyles();
  const p = useLocalSearchParams<{ id: string; mode?: 'invite' | 'edit' }>();
  const id = idParam(p.id);
  const invite = p.mode === 'invite';
  const write = useCanWrite();
  // Android draws the modal edge to edge; the iOS page sheet sits below the status bar already.
  const insets = useSafeAreaInsets();
  const top = Platform.OS === 'android' ? insets.top : 0;
  const form = useConversationEditForm(id, !invite);
  const [names, setNames] = useState<string[]>([]);
  const [title, setTitle] = useState<string>();
  const [openInvite, setOpenInvite] = useState<boolean>();
  const [locked, setLocked] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const d = form.data;
  const next = d && {
    title: (title ?? d.title).trim(),
    openInvite: openInvite ?? d.openInvite,
    locked: locked ?? d.locked,
  };
  const changed = invite
    ? names.length > 0
    : !!d && !!next && (next.title !== d.title || next.openInvite !== d.openInvite || next.locked !== d.locked);

  const save = async () => {
    if (invite && !names.length) return setError(s.needInvitee);
    if (!invite && !next?.title) return setError(s.needTitle);
    setBusy(true);
    setError(undefined);
    try {
      if (invite) await db.messages.invite(id, names);
      else if (d && next)
        await db.messages.edit(id, {
          ...(next.title !== d.title && { title: next.title }),
          ...(next.openInvite !== d.openInvite && { openInvite: next.openInvite }),
          ...(next.locked !== d.locked && { locked: next.locked }),
        });
      refresh(id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      close();
    } catch (e) {
      // It may have landed anyway: reload what the conversation says now.
      refresh(id);
      setError(`${invite ? s.inviteFailed : s.saveFailed} ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={sty.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[sty.top, { paddingTop: top + t.space.s }]}>
        <Button small variant="plain" title={s.cancel} onPress={close} />
        <Text variant="headline" accessibilityRole="header" align="center" style={sty.flex}>
          {invite ? s.inviteTitle : s.editTitle}
        </Text>
        <Button
          small
          title={invite ? s.inviteSend : s.save}
          loading={busy}
          disabled={!changed || !write.ok}
          onPress={() => void save()}
        />
      </View>
      <ScrollView contentContainerStyle={sty.body} keyboardShouldPersistTaps="handled">
        {!write.ok && <Banner tone="warning" icon="lock" text={write.detail ?? write.reason} />}
        {!!error && <Banner tone="warning" icon="error" text={error} />}
        {invite ? (
          <>
            <RecipientsField value={names} onChange={setNames} autoFocus />
            <Text variant="footnote" color="ink2">
              {s.inviteHelp}
            </Text>
          </>
        ) : form.isPending ? (
          <ActivityIndicator color={t.colors.ink3} accessibilityLabel={s.loadingForm} />
        ) : !d || !next ? (
          <Banner
            tone="warning"
            icon="error"
            text={`${s.loadFormFailed} ${errorMessage(form.error)}`}
            action={s.retry}
            onAction={() => void form.refetch()}
          />
        ) : (
          <>
            <TextField label={s.titleLabel} value={title ?? d.title} onChangeText={setTitle} maxLength={100} />
            <View>
              <ToggleRow label={s.openInvite} value={next.openInvite} onChange={setOpenInvite} />
              <ToggleRow label={s.lockedLabel} hint={s.lockedHint} value={next.locked} onChange={setLocked} />
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.surface },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', padding: t.space.s, gap: t.space.s },
  body: { padding: t.space.l, gap: t.space.l },
}));
