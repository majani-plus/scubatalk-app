import type { InfiniteData } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { ConversationSummary, Paged } from 'scubatalk-client';
import { db } from '@/sdk/client';
import { errorMessage, queryClient } from '@/sdk/query';
import { guardWrite } from '@/sdk/session';
import { makeStyles } from '@/theme';
import { Banner, BottomSheet, Button, fadeIn, Icon, type IconName, Text } from '@/ui';
import { sMessages as s } from './strings';

/**
 * Starred state, as far as the app knows. The SDK's conversation data has no star flag, so this reads
 * the Starred list if it's already cached (no request): true / false, or undefined when unknown.
 */
function cachedStarred(id: number): boolean | undefined {
  const q = queryClient.getQueryState<InfiniteData<Paged<ConversationSummary>>>(['conversations', 'starred']);
  // A stale guess would label "Star" on a starred conversation, and the site call is a toggle.
  if (!q?.data || q.isInvalidated || Date.now() - q.dataUpdatedAt > 30_000) return undefined;
  return q.data.pages.some((p) => p.items.some((c) => c.id === id));
}

/** Options for one conversation: invite, edit, star, mark unread, leave (confirmed in the sheet). */
export function ConversationMenu({
  id,
  visible,
  onClose,
  canInvite,
  canEdit,
}: {
  id: number;
  visible: boolean;
  onClose: () => void;
  canInvite?: boolean;
  canEdit?: boolean;
}) {
  const st = useStyles();
  const [starred, setStarred] = useState<boolean | undefined>(() => cachedStarred(id));
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // Leaving the screen waits for the sheet to finish closing, as PostActions does.
  const [goBack, setGoBack] = useState(false);
  const [leftConversation, setLeftConversation] = useState(false);
  // Invite / edit open their screen once the sheet has closed.
  const [openMode, setOpenMode] = useState<'invite' | 'edit'>();
  const open = (mode: 'invite' | 'edit') => {
    if (!guardWrite()) return;
    setOpenMode(mode);
    close();
  };

  const close = () => {
    setConfirmLeave(false);
    setError(undefined);
    onClose();
  };

  const run = async (write: () => Promise<void>, after?: () => void, leaveScreen = false) => {
    setBusy(true);
    setError(undefined);
    try {
      await write();
      after?.();
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setGoBack(leaveScreen);
      close();
    } catch (e) {
      setError(`${s.actionError} ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const items: { icon: IconName; label: string; destructive?: boolean; onPress: () => void }[] = [
    ...(canInvite ? [{ icon: 'follow' as IconName, label: s.invite, onPress: () => open('invite') }] : []),
    ...(canEdit ? [{ icon: 'edit' as IconName, label: s.editConversation, onPress: () => open('edit') }] : []),
    {
      icon: 'star',
      label: starred === undefined ? s.starToggle : starred ? s.unstar : s.star,
      onPress: () =>
        void run(
          () => db.messages.toggleStar(id),
          () => setStarred((v) => (v === undefined ? v : !v)),
        ),
    },
    // Back to the list straight away: reloading this conversation would mark it read again.
    {
      icon: 'markRead',
      label: s.markUnread,
      onPress: () => void run(() => db.messages.toggleRead(id), undefined, true),
    },
    { icon: 'signOut', label: s.leave, destructive: true, onPress: () => setConfirmLeave(true) },
  ];

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      onClosed={() => {
        if (openMode) {
          setOpenMode(undefined);
          router.push({ pathname: '/conversation-edit', params: { id, mode: openMode } } as unknown as Href);
          return;
        }
        if (!goBack) return;
        setGoBack(false);
        if (router.canGoBack()) router.back();
        else router.replace('/');
        // After leaving, drop the cached copy once the screen is gone (not while it could refetch).
        if (leftConversation) queryClient.removeQueries({ queryKey: ['conversation', id] });
      }}
    >
      {!!error && (
        <View style={st.error}>
          <Banner tone="warning" icon="error" text={error} />
        </View>
      )}
      {confirmLeave ? (
        <Animated.View entering={fadeIn} style={st.confirm}>
          <Text variant="headline" accessibilityRole="header">
            {s.leaveTitle}
          </Text>
          <Text variant="subhead" color="ink2">
            {s.leaveText}
          </Text>
          <Button
            block
            title={s.leaveConfirm}
            loading={busy}
            onPress={() =>
              void run(
                () => db.messages.leave(id),
                () => setLeftConversation(true),
                true,
              )
            }
          />
          <Button
            block
            variant="tonal"
            title={s.leaveIgnore}
            disabled={busy}
            onPress={() =>
              void run(
                () => db.messages.leave(id, { ignoreFuture: true }),
                () => setLeftConversation(true),
                true,
              )
            }
          />
          <Button block variant="plain" title={s.cancel} disabled={busy} onPress={() => setConfirmLeave(false)} />
        </Animated.View>
      ) : (
        <>
          {items.map((x) => (
            <Pressable
              key={x.label}
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={x.onPress}
              style={({ pressed }) => [st.item, pressed && st.pressed]}
            >
              <Icon name={x.icon} color={x.destructive ? 'actionText' : 'ink'} />
              <Text variant="bodyUI" color={x.destructive ? 'actionText' : 'ink'}>
                {x.label}
              </Text>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={close}
            style={({ pressed }) => [st.item, st.cancel, pressed && st.pressed]}
          >
            <Text variant="headline" color="link">
              {s.cancel}
            </Text>
          </Pressable>
        </>
      )}
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    minHeight: 52,
    paddingHorizontal: t.space.s,
    borderRadius: 14,
  },
  cancel: { justifyContent: 'center', marginTop: t.space.xs },
  pressed: { backgroundColor: t.colors.fill },
  error: { paddingBottom: t.space.s },
  confirm: { gap: t.space.m, paddingVertical: t.space.s },
}));
