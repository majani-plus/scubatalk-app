import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { parseContent, toPlainText } from 'scubatalk-client';
import { idParam } from '@/lib/format';
import { errorMessage } from '@/sdk/query';
import { makeStyles, useTheme } from '@/theme';
import { Button, Text, TextField } from '@/ui';
import { useEditMedia, useMediaItem } from './queries';
import { sm } from './strings';

/** Edit your own media item's title and description. Opened from the viewer, whose item is cached. */
export function MediaEditScreen() {
  const t = useTheme();
  const st = useStyles();
  const e = sm.editor;
  const id = idParam(useLocalSearchParams<{ id: string }>().id);
  const m = useMediaItem(id).data;
  // ponytail: the description comes back as rendered HTML and is edited as plain text, so it's only sent
  // when changed (else links and formatting would be flattened). Load the raw editor value if that bites.
  const [title, setTitle] = useState(m?.title ?? '');
  const [original] = useState(() => (m?.descriptionHtml ? toPlainText(parseContent(m.descriptionHtml)) : ''));
  const [description, setDescription] = useState(original);
  const [error, setError] = useState<string>();
  const edit = useEditMedia(id);

  const save = () => {
    if (!title.trim()) return setError(e.needTitle);
    setError(undefined);
    edit.mutate(
      { title: title.trim(), ...(description !== original && { description: description.trim() }) },
      {
        onSuccess: () => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.back();
        },
        onError: (x) => setError(`${e.failed} ${errorMessage(x)}`),
      },
    );
  };

  return (
    <KeyboardAvoidingView style={st.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: t.space.xxl, gap: t.space.l }} keyboardShouldPersistTaps="handled">
        <Text variant="title2" accessibilityRole="header">
          {e.title}
        </Text>
        <TextField label={e.titleLabel} value={title} onChangeText={setTitle} error={error} autoFocus />
        <TextField label={e.description} value={description} onChangeText={setDescription} multiline />
        <Button title={e.save} block loading={edit.isPending} onPress={save} />
        <Button variant="plain" title={e.cancel} disabled={edit.isPending} onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.surface },
}));
