import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { idParam } from '@/lib/format';
import { db } from '@/sdk/client';
import { invalidateThread, patchThread } from '@/sdk/hooks';
import { errorMessage, queryClient } from '@/sdk/query';
import { useCanWrite } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { Banner, Button, Chip, Text, TextField } from '@/ui';
import { sThread as s } from './strings';

type Prefix = { id: number; title: string };

/**
 * The thread's edit form as it stands on the site: its title, and its prefix with the choices (when the
 * forum has prefixes). Read fresh each time the screen opens, never from cache.
 */
function useThreadEditForm(id: number) {
  return useQuery({
    queryKey: ['threadEditForm', id],
    enabled: id > 0,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      // ponytail: the SDK has no `threads.editForm`; this reads the same form `threads.edit` saves through.
      const f = await db.forms.load(`/threads/${id}/edit`, { action: '/edit', operation: 'threads.editForm', signal });
      const field = (name: string) => f.fields.find((x) => x.name === name);
      const prefix = field('prefix_id');
      const prefixes: Prefix[] = (prefix?.options ?? [])
        .map((o) => ({ id: Number(o.value), title: o.label }))
        .filter((o) => o.id > 0);
      return {
        title: String(field('title')?.value ?? ''),
        prefixId: prefix ? Number(prefix.value) || 0 : undefined,
        prefixes,
      };
    },
  });
}

/** Change a thread's title and prefix (`canEditTitle`). The route `/thread-edit?id=`. */
export function EditThreadScreen() {
  const t = useTheme();
  const sty = useStyles();
  const id = idParam(useLocalSearchParams<{ id: string }>().id);
  const write = useCanWrite();
  // Android draws the modal edge to edge; the iOS page sheet sits below the status bar already.
  const insets = useSafeAreaInsets();
  const top = Platform.OS === 'android' ? insets.top : 0;
  const form = useThreadEditForm(id);
  const [title, setTitle] = useState<string>();
  const [prefixId, setPrefixId] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const d = form.data;
  const nextTitle = title ?? d?.title ?? '';
  const nextPrefix = prefixId ?? d?.prefixId;
  const changed = !!d && (nextTitle.trim() !== d.title || nextPrefix !== d.prefixId);

  const save = async () => {
    if (!d) return;
    if (!nextTitle.trim()) return setError(s.needTitle);
    setBusy(true);
    setError(undefined);
    const patch = {
      ...(nextTitle.trim() !== d.title && { title: nextTitle.trim() }),
      ...(nextPrefix !== d.prefixId && { prefixId: nextPrefix }),
    };
    try {
      await db.threads.edit(id, patch);
      const prefix = d.prefixes.find((x) => x.id === nextPrefix)?.title;
      patchThread(id, (pg) => ({
        ...pg,
        ...(patch.title && { title: patch.title }),
        ...('prefixId' in patch && { prefix }),
      }));
      // Lists show the title and prefix too.
      void queryClient.invalidateQueries({ queryKey: ['forum'] });
      void queryClient.invalidateQueries({ queryKey: ['watched'] });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      close();
    } catch (e) {
      // The site may have saved it anyway (it can tidy a title, which reads back as unsaved): reload.
      void invalidateThread(id);
      setError(`${s.saveFailed} ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={sty.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[sty.top, { paddingTop: top + t.space.s }]}>
        <Button small variant="plain" title={s.cancel} onPress={close} />
        <Text variant="headline" accessibilityRole="header" align="center" style={sty.flex}>
          {s.editTitle}
        </Text>
        <Button small title={s.save} loading={busy} disabled={!changed || !write.ok} onPress={() => void save()} />
      </View>
      <ScrollView contentContainerStyle={sty.body} keyboardShouldPersistTaps="handled">
        {!write.ok && <Banner tone="warning" icon="lock" text={write.detail ?? write.reason} />}
        {!!error && <Banner tone="warning" icon="error" text={error} />}
        {form.isPending ? (
          <ActivityIndicator color={t.colors.ink3} accessibilityLabel={s.loading} />
        ) : !d ? (
          <Banner
            tone="warning"
            icon="error"
            text={`${s.loadFailed} ${errorMessage(form.error)}`}
            action={s.retry}
            onAction={() => void form.refetch()}
          />
        ) : (
          <>
            <TextField label={s.title} value={nextTitle} onChangeText={setTitle} maxLength={150} autoFocus />
            {d.prefixId !== undefined && d.prefixes.length > 0 && (
              <View style={sty.group}>
                <Text variant="footnote" weight="600" color="ink2">
                  {s.prefix}
                </Text>
                <View style={sty.chips} accessibilityRole="radiogroup" accessibilityLabel={s.prefix}>
                  {[{ id: 0, title: s.noPrefix }, ...d.prefixes].map((x) => (
                    <Chip
                      key={x.id}
                      label={x.title}
                      selected={nextPrefix === x.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: nextPrefix === x.id }}
                      onPress={() => setPrefixId(x.id)}
                    />
                  ))}
                </View>
              </View>
            )}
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
  group: { gap: t.space.s },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
}));
