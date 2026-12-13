import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { invalidateOwnProfile } from '@/sdk/account';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { useMember } from '@/features/profile/queries';
import { useSession } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Banner, Button } from '@/ui';
import { ss } from '../strings';
import { Label } from './AccountForm';
import { uploadResize } from './crop';
import { AvatarCropSheet, BannerPositionSheet } from './PhotoAdjust';

type Kind = 'remove' | 'crop' | 'load';
type Recrop = { uri: string; start: { x: number; y: number }; box: number };
type BannerPos = { url: string; positionY: number };
type Picked = { uri: string; blob: Blob; name: string };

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

/** Change the avatar, change or remove the banner. Each saves straight away, apart from the profile form. */
export function ProfilePhotos() {
  const t = useTheme();
  const st = useStyles();
  const { user } = useSession();
  // The session user only refreshes on the next page load; show the new avatar now.
  const [avatarUrl, setAvatarUrl] = useState<string>();
  const [busy, setBusy] = useState<Kind>();
  const [msg, setMsg] = useState<{ tone: 'navy' | 'warning'; text: string }>();
  // Open adjusters: a picked photo (uploaded with its crop or position) or the current avatar (re-cropped).
  const [avatarPick, setAvatarPick] = useState<Picked>();
  const [recrop, setRecrop] = useState<Recrop>();
  const [bannerPick, setBannerPick] = useState<Picked>();
  // The current banner: the one uploaded this visit, else the profile's (when the site shows it).
  const member = useMember(user?.id ?? 0);
  const [lastBanner, setLastBanner] = useState<BannerPos>();
  const banner = lastBanner ?? member.data?.banner;
  const [rebanner, setRebanner] = useState<BannerPos>();
  const current = avatarUrl ?? user?.avatarUrl;

  const run = async (kind: Kind, fn: () => Promise<string | undefined>) => {
    setBusy(kind);
    setMsg(undefined);
    try {
      const text = await fn();
      if (text) {
        setMsg({ tone: 'navy', text });
        invalidateOwnProfile();
      }
    } catch (e) {
      setMsg({ tone: 'warning', text: errorMessage(e) });
    } finally {
      setBusy(undefined);
    }
  };

  const choose = async (kind: 'avatar' | 'banner') => {
    setMsg(undefined);
    try {
      const p = await pick(kind);
      if (kind === 'avatar') setAvatarPick(p);
      else setBannerPick(p);
    } catch (e) {
      setMsg({ tone: 'warning', text: errorMessage(e) });
    }
  };
  const changeAvatar = () => choose('avatar');

  /** Re-crop the current avatar: opens at the saved crop, on the uncropped original. */
  const adjustAvatar = async () => {
    setBusy('load');
    setMsg(undefined);
    try {
      const a = await db.account.avatar();
      if (!a.custom || !a.originalUrl) setMsg({ tone: 'navy', text: ss.cropNoCustom });
      else setRecrop({ uri: a.originalUrl, start: { x: a.cropX, y: a.cropY }, box: a.size });
    } catch (e) {
      setMsg({ tone: 'warning', text: errorMessage(e) });
    } finally {
      setBusy(undefined);
    }
  };
  const changeBanner = () => choose('banner');

  // The sheet closes either way, so the result (or error) shows in the banner below the photos.
  const saveAvatar = async (x: number, y: number) => {
    await run('crop', async () => {
      const { urls } = avatarPick
        ? await db.account.uploadAvatar(avatarPick.blob, avatarPick.name, { cropX: x, cropY: y })
        : await db.account.setAvatarCrop(x, y);
      setAvatarUrl(urls.l ?? urls.m ?? urls.o);
      return ss.avatarSaved;
    });
    setAvatarPick(undefined);
    setRecrop(undefined);
  };

  const saveBanner = async (positionY: number) => {
    await run('crop', async () => {
      if (bannerPick) {
        await db.account.uploadBanner(bannerPick.blob, bannerPick.name, { positionY });
        setLastBanner({ url: bannerPick.uri, positionY });
      } else if (rebanner) {
        await db.account.setBannerPosition(positionY);
        setLastBanner({ ...rebanner, positionY });
      }
      return ss.bannerSaved;
    });
    setBannerPick(undefined);
    setRebanner(undefined);
  };

  const removeBanner = () =>
    Alert.alert(ss.removeBannerConfirm, undefined, [
      { text: ss.cancel, style: 'cancel' },
      {
        text: ss.remove,
        style: 'destructive',
        onPress: () =>
          run('remove', async () => {
            await db.account.removeBanner();
            setLastBanner(undefined);
            return ss.bannerRemoved;
          }),
      },
    ]);

  return (
    <>
      <Label text={ss.photos} />
      <View style={st.row}>
        <Avatar name={user?.name ?? '?'} url={current} size={t.size.avatarLg} />
        <View style={st.buttons}>
          <Button
            small
            variant="tonal"
            icon="camera"
            title={ss.changeAvatar}
            disabled={!!busy}
            onPress={() => void changeAvatar()}
          />
          {!!current && (
            <Button
              small
              variant="tonal"
              icon="edit"
              title={ss.adjustAvatar}
              loading={busy === 'load'}
              disabled={!!busy}
              onPress={() => void adjustAvatar()}
            />
          )}
          <Button
            small
            variant="tonal"
            icon="photo"
            title={ss.changeBanner}
            disabled={!!busy}
            onPress={() => void changeBanner()}
          />
          {!!banner && (
            <Button
              small
              variant="tonal"
              icon="edit"
              title={ss.adjustBanner}
              disabled={!!busy}
              onPress={() => setRebanner(banner)}
            />
          )}
          <Button
            small
            variant="plain"
            title={ss.removeBanner}
            loading={busy === 'remove'}
            disabled={!!busy}
            onPress={removeBanner}
          />
        </View>
      </View>
      {msg && <Banner tone={msg.tone} icon={msg.tone === 'warning' ? 'error' : 'check'} text={msg.text} />}
      <AvatarCropSheet
        uri={avatarPick?.uri ?? recrop?.uri}
        start={avatarPick ? undefined : recrop?.start}
        box={avatarPick ? undefined : recrop?.box}
        busy={busy === 'crop'}
        onSave={(x, y) => void saveAvatar(x, y)}
        onClose={() => {
          setAvatarPick(undefined);
          setRecrop(undefined);
        }}
      />
      <BannerPositionSheet
        uri={bannerPick?.uri ?? rebanner?.url}
        startPct={bannerPick ? undefined : rebanner?.positionY}
        busy={busy === 'crop'}
        onSave={(y) => void saveBanner(y)}
        onClose={() => {
          setBannerPick(undefined);
          setRebanner(undefined);
        }}
      />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.l },
  buttons: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
}));
