import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, View } from 'react-native';
import { errorMessage } from '@/sdk/query';
import { makeStyles } from '@/theme';
import { Button, Chip, Skeleton, Text, TextField } from '@/ui';
import { addLabel, mergeLabels } from './labels';
import { saveBookmark, useBookmarkForm } from './queries';
import { sb } from './strings';

/**
 * Edit a bookmark's private note and labels: a page sheet. `postId` set = open. Loads the bookmark first,
 * because saving replaces both the note and the labels.
 */
export function BookmarkEditSheet({ postId, onClose }: { postId?: number; onClose: () => void }) {
  const st = useStyles();
  const form = useBookmarkForm(postId);
  // Edits start from the loaded bookmark; undefined = untouched.
  const [note, setNote] = useState<string>();
  const [labels, setLabels] = useState<string[]>();
  const [extra, setExtra] = useState<string[]>([]);
  const [newLabel, setNewLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const close = () => {
    setNote(undefined);
    setLabels(undefined);
    setExtra([]);
    setNewLabel('');
    setError(undefined);
    onClose();
  };
  const curNote = note ?? form.data?.note ?? '';
  const curLabels = labels ?? form.data?.labels ?? [];
  const all = mergeLabels(form.data?.allLabels ?? [], form.data?.labels ?? [], extra);
  const toggle = (l: string) => setLabels(curLabels.includes(l) ? curLabels.filter((x) => x !== l) : [...curLabels, l]);
  const add = () => {
    const next = addLabel(all, newLabel);
    const added = next.at(-1);
    if (next !== all && added) {
      setExtra((x) => [...x, added]);
      setLabels([...curLabels, added]);
    } else if (newLabel.trim()) {
      // An existing label: just pick it.
      const hit = all.find((l) => l.toLowerCase() === newLabel.trim().toLowerCase());
      if (hit && !curLabels.includes(hit)) setLabels([...curLabels, hit]);
    }
    setNewLabel('');
  };
  const save = async () => {
    if (!postId || !form.data) return;
    setBusy(true);
    setError(undefined);
    try {
      await saveBookmark(postId, curNote, curLabels);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      close();
    } catch (e) {
      setError(`${sb.failed} ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={!!postId} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <KeyboardAvoidingView style={st.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
          <Text variant="title2" accessibilityRole="header">
            {sb.editTitle}
          </Text>
          {form.isError ? (
            <>
              <Text variant="subhead" color="ink2" accessibilityLiveRegion="polite">
                {`${sb.loadFormError} ${errorMessage(form.error)}`}
              </Text>
              <Button variant="tonal" title={sb.retry} onPress={() => void form.refetch()} />
            </>
          ) : !form.data ? (
            <View style={st.skel}>
              <Skeleton height={96} radius={16} />
              <Skeleton width="60%" height={32} radius={16} />
            </View>
          ) : (
            <>
              <TextField
                label={sb.note}
                placeholder={sb.notePlaceholder}
                value={curNote}
                onChangeText={setNote}
                multiline
                textAlignVertical="top"
              />
              <Text variant="footnote" weight="600" color="ink2" accessibilityRole="header">
                {sb.labels}
              </Text>
              {all.length > 0 ? (
                <View style={st.chips}>
                  {all.map((l) => (
                    <Chip
                      key={l}
                      label={l}
                      selected={curLabels.includes(l)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: curLabels.includes(l) }}
                      onPress={() => toggle(l)}
                    />
                  ))}
                </View>
              ) : (
                <Text variant="footnote" color="ink3">
                  {sb.noLabels}
                </Text>
              )}
              <View style={st.addRow}>
                <View style={st.flex}>
                  <TextField
                    label={sb.newLabel}
                    placeholder={sb.newLabelPlaceholder}
                    value={newLabel}
                    onChangeText={setNewLabel}
                    onSubmitEditing={add}
                    returnKeyType="done"
                    autoCorrect={false}
                  />
                </View>
                <Button small variant="tonal" icon="add" title={sb.add} disabled={!newLabel.trim()} onPress={add} />
              </View>
              {!!error && (
                <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
                  {error}
                </Text>
              )}
              <Button title={sb.save} block loading={busy} disabled={busy} onPress={() => void save()} />
            </>
          )}
          <Button variant="plain" title={sb.cancel} disabled={busy} onPress={close} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.surface },
  flex: { flex: 1 },
  body: { padding: t.space.xxl, gap: t.space.l },
  skel: { gap: t.space.m },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: t.space.s },
}));
