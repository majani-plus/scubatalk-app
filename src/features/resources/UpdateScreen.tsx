import { File } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { isScubaTalkError, markdownToHtml, type UploadedAttachment } from 'scubatalk-client';
import { MarkdownField } from '@/features/settings/account/AccountForm';
import { idParam } from '@/lib/format';
import { errorMessage } from '@/sdk/query';
import { guardWrite } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { Banner, Button, Chip, Skeleton, Text, TextField } from '@/ui';
import { removeVersionFile, usePostResourceUpdate, useResourceUpdateForm, uploadVersionFile } from './queries';
import { sr } from './strings';
import { type UpdateDraft, updateProblem } from './update';

/**
 * Post an update (title + message) or release a new version (version + file or web address, with optional
 * release notes) to your own resource. Public and notifies watchers, so it asks first and never retries on its
 * own.
 */
export function UpdateScreen() {
  const t = useTheme();
  const st = useStyles();
  const v = sr.post;
  const params = useLocalSearchParams<{ id: string; mode?: string; current?: string }>();
  const id = idParam(params.id);
  const mode = params.mode === 'version' ? 'version' : 'update';
  const form = useResourceUpdateForm(id);
  const hosted = !!form.data?.version;
  const post = usePostResourceUpdate(id);
  const [d, setD] = useState<UpdateDraft>({ mode, title: '', message: '', version: '', source: 'url', url: '' });
  const [file, setFile] = useState<UploadedAttachment>();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  // The site may have taken it without saying so: no second try from here.
  const [uncertain, setUncertain] = useState(false);
  const set = (patch: Partial<UpdateDraft>) => {
    setError(undefined);
    setD((x) => ({ ...x, ...patch }));
  };
  const source = hosted ? d.source : 'url';

  async function pickFile() {
    const versionForm = form.data?.version;
    if (!versionForm) return;
    const r = await File.pickFileAsync();
    if (r.canceled) return;
    setUploading(true);
    setError(undefined);
    try {
      if (file) await removeVersionFile(versionForm, file.id).catch(() => undefined);
      const a = await uploadVersionFile(versionForm, r.result as unknown as Blob, r.result.name);
      setFile(a);
      set({ fileId: a.id });
    } catch (e) {
      setFile(undefined);
      set({ fileId: undefined });
      setError(`${v.uploadFailed} ${errorMessage(e)}`);
    } finally {
      setUploading(false);
    }
  }

  const send = () => {
    const draft = { ...d, source };
    const problem = updateProblem(draft);
    if (problem) return setError(v.problems[problem]);
    if (!guardWrite()) return;
    Alert.alert(v.confirmTitle, mode === 'version' ? v.confirmVersion(d.version.trim()) : v.confirmUpdate, [
      { text: v.cancel, style: 'cancel' },
      {
        text: v.send,
        onPress: () =>
          post.mutate(
            {
              ...(d.title.trim() && {
                title: d.title.trim(),
                message: markdownToHtml(d.message.trim()),
                attachmentHash: form.data?.update.attachmentHash,
              }),
              ...(mode === 'version' && {
                version: d.version.trim(),
                ...(source === 'url'
                  ? { downloadUrl: d.url.trim() }
                  : { versionAttachmentHash: form.data?.version?.attachmentHash }),
              }),
            },
            {
              onSuccess: () => {
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                router.back();
              },
              onError: (e) => {
                if (isScubaTalkError(e) && e.outcome === 'unknown') {
                  setUncertain(true);
                  setError(v.unknown);
                } else setError(`${v.failed} ${errorMessage(e)}`);
              },
            },
          ),
      },
    ]);
  };

  const notes = (
    <>
      <TextField
        label={v.title}
        placeholder={v.titlePlaceholder}
        value={d.title}
        onChangeText={(title) => set({ title })}
        maxLength={100}
      />
      <MarkdownField label={v.message} value={d.message} lossy={false} onChange={(message) => set({ message })} />
    </>
  );

  return (
    <KeyboardAvoidingView style={st.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: t.space.xxl, gap: t.space.l }} keyboardShouldPersistTaps="handled">
        <Text variant="title2" accessibilityRole="header">
          {mode === 'version' ? v.release : v.update}
        </Text>
        <Text variant="subhead" color="ink2">
          {mode === 'version' ? v.versionHelp : v.updateHelp}
        </Text>
        {form.isError ? (
          <>
            <Banner tone="warning" icon="error" text={`${v.formError} ${errorMessage(form.error)}`} />
            <Button variant="tonal" title={v.retry} onPress={() => void form.refetch()} />
          </>
        ) : !form.data ? (
          <View style={st.skel}>
            <Skeleton height={54} radius={16} />
            <Skeleton height={120} radius={16} />
          </View>
        ) : mode === 'update' ? (
          notes
        ) : (
          <>
            <TextField
              label={v.version}
              placeholder={v.versionPlaceholder}
              value={d.version}
              onChangeText={(version) => set({ version })}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={25}
            />
            {!!params.current && (
              <Text variant="footnote" color="ink2">
                {v.current(params.current)}
              </Text>
            )}
            <Text variant="footnote" weight="600" color="ink2" accessibilityRole="header">
              {v.source}
            </Text>
            {hosted ? (
              <View style={st.chips} accessibilityRole="radiogroup">
                {(['file', 'url'] as const).map((k) => (
                  <Chip
                    key={k}
                    label={v[k]}
                    selected={source === k}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: source === k }}
                    onPress={() => set({ source: k })}
                  />
                ))}
              </View>
            ) : (
              <Text variant="footnote" color="ink2">
                {v.noHosting}
              </Text>
            )}
            {source === 'url' ? (
              <>
                <TextField
                  label={v.url}
                  placeholder={v.urlPlaceholder}
                  value={d.url}
                  onChangeText={(url) => set({ url })}
                  keyboardType="url"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text variant="footnote" color="ink2">
                  {v.urlHelp}
                </Text>
              </>
            ) : (
              <View style={st.file}>
                {!!file && (
                  <Text variant="bodyUI" numberOfLines={1} style={st.flex}>
                    {file.filename}
                  </Text>
                )}
                <Button
                  small
                  variant="tonal"
                  icon="add"
                  title={uploading ? v.uploading : file ? v.replaceFile : v.pickFile}
                  loading={uploading}
                  disabled={uploading || post.isPending}
                  onPress={() => void pickFile()}
                />
              </View>
            )}
            <Text variant="footnote" weight="600" color="ink2" accessibilityRole="header" style={st.notesHead}>
              {v.notes}
            </Text>
            <Text variant="footnote" color="ink2">
              {v.notesHelp}
            </Text>
            {notes}
          </>
        )}
        {!!error && (
          <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
        <Button
          title={mode === 'version' ? v.sendVersion : v.sendUpdate}
          block
          loading={post.isPending}
          disabled={!form.data || post.isPending || uploading || uncertain}
          onPress={send}
        />
        <Button variant="plain" title={v.cancel} disabled={post.isPending} onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.surface },
  flex: { flex: 1 },
  skel: { gap: t.space.m },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
  file: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  notesHead: { marginTop: t.space.m },
}));
