import type { db } from '@/sdk/client';

export type Picked = { uri: string; blob: Blob; name: string };
export type Pos = { left: `${number}%`; top: `${number}%` };
/** A chosen avatar: the photo (new, or the site's original), its crop, and the same as a preview position. */
export type AvatarChange = { uri: string; crop: { x: number; y: number }; box?: number; pos: Pos; file?: Picked };
export type BannerChange = { remove: true } | { url: string; positionY: number; file?: Picked };
export type Photos = { avatar?: AvatarChange; banner?: BannerChange };
export type PhotoKind = keyof Photos;

type Api = Pick<
  typeof db.account,
  'uploadAvatar' | 'setAvatarCrop' | 'uploadBanner' | 'setBannerPosition' | 'removeBanner'
>;

/**
 * Sends staged photo changes, avatar first: `start` before each, `sent` once it's on the site. Throws at the
 * first failure, so whatever wasn't `sent` is still to do.
 */
export async function sendPhotos(
  { avatar, banner }: Photos,
  api: Api,
  on: { start: (k: PhotoKind) => void; sent: (k: PhotoKind) => void },
) {
  if (avatar) {
    on.start('avatar');
    if (avatar.file)
      await api.uploadAvatar(avatar.file.blob, avatar.file.name, { cropX: avatar.crop.x, cropY: avatar.crop.y });
    else await api.setAvatarCrop(avatar.crop.x, avatar.crop.y);
    on.sent('avatar');
  }
  if (banner) {
    on.start('banner');
    if ('remove' in banner) await api.removeBanner();
    else if (banner.file) await api.uploadBanner(banner.file.blob, banner.file.name, { positionY: banner.positionY });
    else await api.setBannerPosition(banner.positionY);
    on.sent('banner');
  }
}
