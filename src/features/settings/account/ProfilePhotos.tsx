import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';
import { useMember } from '@/features/profile/queries';
import { invalidateOwnProfile } from '@/sdk/account';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { useSession } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Banner, Button, Text } from '@/ui';
import { ss } from '../strings';
import { Label } from './AccountForm';
import { uploadResize } from './crop';
import { AvatarCropSheet, BannerPositionSheet } from './PhotoAdjust';
import { type PhotoKind, type Photos, type Picked, sendPhotos } from './photos';

/**
 * Pick a photo, uncropped: the avatar crop and banner position are chosen in our own sheets before upload. It's
 * shrunk (see `MAX_UPLOAD`) and saved as JPEG at 0.85 first, so a phone's full-size photo doesn't go up.
 */
async function pick(kind: 'avatar' | 'banner'): Promise<Picked | undefined> {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.8,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  const asset = r.assets?.[0];
  if (r.canceled || !asset) return;
  // Loaded on use: dev clients built before the module was added still open every other screen.
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
  const ctx = ImageManipulator.manipulate(asset.uri);
  const resize = uploadResize(kind, asset.width, asset.height);
  if (resize) ctx.resize(resize);
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  const file = new File(out.uri);
  const base = (asset.fileName ?? kind).replace(/\.[^.]*$/, '');
  return { uri: out.uri, blob: file as unknown as Blob, name: `${base}.jpg` };
}

/**
 * Avatar and banner changes, held on the device until the profile's Save sends them (`apply`). What's
 * saved stays shown from here: the session only learns the new avatar on its next page load.
 */
export function usePhotoDraft() {
  const [draft, setDraft] = useState<Photos>({});
  const [saved, setSaved] = useState<Photos>({});
  const [step, setStep] = useState<'avatar' | 'banner'>();
  const [error, setError] = useState<Error>();
  const [done, setDone] = useState(false);

  const stage = (patch: Photos) => {
    setError(undefined);
    setDone(false);
    setDraft((d) => ({ ...d, ...patch }));
  };

  /** Sends the staged photos. Stops at a failure (the rest stays staged, to retry); true when all went. */
  const apply = async () => {
    setError(undefined);
    setDone(false);
    let at: PhotoKind = 'avatar';
    try {
      await sendPhotos(draft, db.account, {
        start: (k) => {
          at = k;
          setStep(k);
        },
        sent: (k) => {
          // Uploaded: further crops of it go through setAvatarCrop.
          const sentOne = draft[k] && 'file' in draft[k] ? { ...draft[k], file: undefined } : draft[k];
          setSaved((x) => ({ ...x, [k]: sentOne }));
          setDraft((x) => ({ ...x, [k]: undefined }));
        },
      });
      if (draft.avatar || draft.banner) {
        invalidateOwnProfile();
        setDone(true);
      }
      return true;
    } catch (e) {
      setError(new Error(`${at === 'avatar' ? ss.avatarFailed : ss.bannerFailed} ${errorMessage(e)}`, { cause: e }));
      return false;
    } finally {
      setStep(undefined);
    }
  };

  return {
    draft,
    /** What to show: staged changes over the ones saved this visit. */
    shown: { avatar: draft.avatar ?? saved.avatar, banner: draft.banner ?? saved.banner } as Photos,
    stage,
    dirty: !!draft.avatar || !!draft.banner,
    apply,
    progress: step === 'avatar' ? ss.savingAvatar : step === 'banner' ? ss.savingBanner : undefined,
    error,
    done,
    /** An edit elsewhere in the form: the last result no longer describes it. */
    clearStatus: () => setDone(false),
  };
}

export type PhotoDraft = ReturnType<typeof usePhotoDraft>;

/** Change the avatar, change or remove the banner: previewed here, sent with the profile's Save. */
export function ProfilePhotos({ photos }: { photos: PhotoDraft }) {
  const t = useTheme();
  const st = useStyles();
  const { user } = useSession();
  const member = useMember(user?.id ?? 0);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'navy' | 'warning'; text: string }>();
  // Open adjusters: a photo with its starting crop or position, and the picked file when it's new.
  const [avatarEdit, setAvatarEdit] = useState<{
    uri: string;
    start?: { x: number; y: number };
    box?: number;
    file?: Picked;
  }>();
  const [bannerEdit, setBannerEdit] = useState<{ uri: string; startPct?: number; file?: Picked }>();

  const avatar = photos.shown.avatar;
  const change = photos.shown.banner;
  const banner = change ? ('remove' in change ? undefined : change) : member.data?.banner;
  const removing = !!photos.draft.banner && 'remove' in photos.draft.banner;
  const d = t.size.avatarLg;

  const choose = async (kind: 'avatar' | 'banner') => {
    setMsg(undefined);
    try {
      const p = await pick(kind);
      if (!p) return;
      if (kind === 'avatar') setAvatarEdit({ uri: p.uri, file: p });
      else setBannerEdit({ uri: p.uri, file: p });
    } catch (e) {
      setMsg({ tone: 'warning', text: errorMessage(e) });
    }
  };

  /** Re-crop: the photo chosen here, else the site's uncropped original at its saved crop. */
  const adjustAvatar = async () => {
    setMsg(undefined);
    if (avatar)
      return setAvatarEdit({ uri: avatar.uri, start: avatar.crop, box: avatar.box, file: photos.draft.avatar?.file });
    setLoading(true);
    try {
      const a = await db.account.avatar();
      if (!a.custom || !a.originalUrl) setMsg({ tone: 'navy', text: ss.cropNoCustom });
      else setAvatarEdit({ uri: a.originalUrl, start: { x: a.cropX, y: a.cropY }, box: a.size });
    } catch (e) {
      setMsg({ tone: 'warning', text: errorMessage(e) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Label text={ss.photos} />
      <View style={st.row}>
        {avatar ? (
          <Image
            source={{ uri: avatar.uri }}
            contentFit="cover"
            contentPosition={avatar.pos}
            style={{ width: d, height: d, borderRadius: d / 2 }}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <Avatar name={user?.name ?? '?'} url={user?.avatarUrl} size={d} />
        )}
        <View style={st.buttons}>
          <Button
            small
            variant="tonal"
            icon="camera"
            title={ss.changeAvatar}
            disabled={loading}
            onPress={() => void choose('avatar')}
          />
          {(!!avatar || !!user?.avatarUrl) && (
            <Button
              small
              variant="tonal"
              icon="edit"
              title={ss.adjustAvatar}
              loading={loading}
              disabled={loading}
              onPress={() => void adjustAvatar()}
            />
          )}
          <Button small variant="tonal" icon="photo" title={ss.changeBanner} onPress={() => void choose('banner')} />
          {!!banner && (
            <>
              <Button
                small
                variant="tonal"
                icon="edit"
                title={ss.adjustBanner}
                onPress={() =>
                  setBannerEdit({
                    uri: banner.url,
                    startPct: banner.positionY,
                    file: photos.draft.banner && 'file' in photos.draft.banner ? photos.draft.banner.file : undefined,
                  })
                }
              />
              <Button
                small
                variant="plain"
                title={ss.removeBanner}
                onPress={() => photos.stage({ banner: { remove: true } })}
              />
            </>
          )}
        </View>
      </View>
      {!!banner && (
        <Image
          source={{ uri: banner.url }}
          contentFit="cover"
          contentPosition={{ left: '50%', top: `${banner.positionY}%` }}
          style={st.banner}
          accessibilityIgnoresInvertColors
        />
      )}
      {removing && (
        <View style={st.note}>
          <Text variant="footnote" color="ink2" style={st.flex}>
            {ss.bannerRemovedPending}
          </Text>
          <Button small variant="plain" title={ss.undoRemove} onPress={() => photos.stage({ banner: undefined })} />
        </View>
      )}
      {photos.dirty && !removing && (
        <Text variant="footnote" color="ink2">
          {ss.photosPending}
        </Text>
      )}
      {msg && <Banner tone={msg.tone} icon={msg.tone === 'warning' ? 'error' : 'check'} text={msg.text} />}
      <AvatarCropSheet
        uri={avatarEdit?.uri}
        start={avatarEdit?.start}
        box={avatarEdit?.box}
        onSave={(x, y, pos) => {
          if (avatarEdit)
            photos.stage({
              avatar: { uri: avatarEdit.uri, box: avatarEdit.box, file: avatarEdit.file, crop: { x, y }, pos },
            });
          setAvatarEdit(undefined);
        }}
        onClose={() => setAvatarEdit(undefined)}
      />
      <BannerPositionSheet
        uri={bannerEdit?.uri}
        startPct={bannerEdit?.startPct}
        onSave={(positionY) => {
          if (bannerEdit) photos.stage({ banner: { url: bannerEdit.uri, positionY, file: bannerEdit.file } });
          setBannerEdit(undefined);
        }}
        onClose={() => setBannerEdit(undefined)}
      />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.l },
  buttons: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
  banner: { width: '100%', aspectRatio: 3, borderRadius: t.radius.tile, marginTop: t.space.s },
  note: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
}));
