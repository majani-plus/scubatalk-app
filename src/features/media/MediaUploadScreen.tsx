import { File } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { isScubaTalkError } from 'scubatalk-client';
import { db } from '@/sdk/client';
import { errorMessage, queryClient } from '@/sdk/query';
import { makeStyles, useTheme } from '@/theme';
import { Banner, Button, Chip, Icon, Text, TextField } from '@/ui';
import { sm } from './strings';

/**
 * Upload targets. The SDK can't list media categories yet, so these come from the gallery's category list.
 * ponytail: fixed list, and whether each takes direct uploads is unverified (the site answers FORBIDDEN
 * when it doesn't); read the categories from the gallery page once the SDK parses them.
 */
const CATEGORIES = [
  { id: 500, name: 'Member Galleries' },
  { id: 508, name: 'Fish' },
  { id: 511, name: 'Reef Scenes' },
  { id: 513, name: 'Wreck Diving' },
  { id: 514, name: 'Divers' },
  { id: 524, name: 'Topside' },
  { id: 533, name: 'Gear & Equipment' },
] as const;

type Picked = { uri: string; name: string; width: number; height: number };

/** Upload one photo to the gallery: pick, choose a category, title and description, then open the new item. */
export function MediaUploadScreen() {
  const t = useTheme();
  const st = useStyles();
  const u = sm.uploader;
  const [photo, setPhoto] = useState<Picked>();
  const [category, setCategory] = useState<number>(CATEGORIES[0].id);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // No swipe-away mid-upload: finishing would then pop whatever screen is on top.
  const nav = useNavigation();
  useEffect(() => nav.setOptions({ gestureEnabled: !busy }), [nav, busy]);

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      // JPEG rather than HEIC, which the site may not take.
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    const a = r.assets?.[0];
    if (r.canceled || !a) return;
    const name = a.fileName ?? new File(a.uri).name;
    setPhoto({ uri: a.uri, name, width: a.width, height: a.height });
    setError(undefined);
  };

  const upload = async () => {
    if (!photo) return setError(u.needPhoto);
    setBusy(true);
    setError(undefined);
    try {
      const file = new File(photo.uri);
      const r = await db.media.upload({ categoryId: category }, file as unknown as Blob, photo.name, {
        title: title.trim() || photo.name,
        description: description.trim(),
      });
      void queryClient.invalidateQueries({ queryKey: ['media-list'] });
      void queryClient.invalidateQueries({ queryKey: ['feed', 'media'] });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
      if (r.mediaId > 0) router.push({ pathname: '/media/[id]', params: { id: r.mediaId } });
    } catch (e) {
      setError(isScubaTalkError(e) && e.outcome === 'unknown' ? u.maybe : `${u.failed} ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={st.screen}>
      <View style={st.top}>
        <Button small variant="plain" title={u.cancel} disabled={busy} onPress={() => router.back()} />
        <Text variant="headline" accessibilityRole="header" align="center" style={st.center}>
          {u.title}
        </Text>
        <Button small title={u.upload} disabled={!photo} loading={busy} onPress={upload} />
      </View>
      <ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
        {!!error && <Banner tone="warning" icon="error" text={error} />}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={photo ? `${u.change}, ${photo.name}` : u.choose}
          disabled={busy}
          onPress={() => void pick()}
          style={({ pressed }) => [st.photo, pressed && { opacity: 0.8 }]}
        >
          {photo ? (
            <Image
              source={photo.uri}
              contentFit="contain"
              style={[st.image, { aspectRatio: photo.width && photo.height ? photo.width / photo.height : 1 }]}
            />
          ) : (
            <View style={st.placeholder}>
              <Icon name="photo" size={32} color="ink2" />
              <Text variant="headline" color="link">
                {u.choose}
              </Text>
            </View>
          )}
        </Pressable>
        {!!photo && <Button small variant="plain" title={u.change} disabled={busy} onPress={() => void pick()} />}
        <View style={st.field}>
          <Text variant="footnote" weight="600" color="ink2">
            {u.category}
          </Text>
          <View style={st.chips}>
            {CATEGORIES.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                selected={category === c.id}
                accessibilityState={{ selected: category === c.id }}
                onPress={() => setCategory(c.id)}
              />
            ))}
          </View>
        </View>
        <TextField label={u.titleLabel} value={title} onChangeText={setTitle} maxLength={100} />
        <TextField
          label={u.description}
          value={description}
          onChangeText={setDescription}
          multiline
          textAlignVertical="top"
          style={{ minHeight: t.size.buttonHeight * 2 }}
        />
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.surface },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: t.space.s,
    paddingTop: t.space.m,
    paddingBottom: t.space.s,
  },
  center: { flex: 1 },
  content: { padding: t.space.l, gap: t.space.l, paddingBottom: t.space.huge },
  photo: { borderRadius: t.radius.card, overflow: 'hidden', backgroundColor: t.colors.fill },
  image: { width: '100%', maxHeight: 360 },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: t.space.s, paddingVertical: t.space.huge },
  field: { gap: t.space.s },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
}));
