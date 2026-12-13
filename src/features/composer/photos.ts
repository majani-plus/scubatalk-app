import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';
import type { ReplyForm, UploadedAttachment } from 'scubatalk-client';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { cs } from './strings';

/** Uploaded photos as the site's attachment BBCode, appended to a message's HTML. */
export const photosHtml = (photos: readonly UploadedAttachment[]) =>
  photos.length ? `<p>${photos.map((a) => `[ATTACH=full]${a.id}[/ATTACH]`).join(' ')}</p>` : '';

/** Photos picked and uploaded so far, with the site form they went into (its hash goes with the message). */
export type PhotoSet = { form?: ReplyForm; photos: UploadedAttachment[] };

/**
 * Photos for a message: pick from the library, upload into the site's form, remove again. `getForm` loads
 * that form (reply, new thread, new conversation…); it's called on the first photo, after picking, so
 * opening a composer costs no request. The photos stay tied to the form they were uploaded into.
 */
export function usePhotos(getForm: () => Promise<ReplyForm | undefined>, onError: (text: string) => void) {
  const [set, setSet] = useState<PhotoSet>({ photos: [] });
  const [uploading, setUploading] = useState(false);

  async function add() {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    const asset = r.assets?.[0];
    if (r.canceled || !asset) return;
    setUploading(true);
    try {
      const form = set.form ?? (await getForm());
      if (!form?.attachmentHashCombined) throw new Error(cs.noUploads);
      const file = new File(asset.uri);
      const a = await db.attachments.upload(form, file as unknown as Blob, asset.fileName ?? file.name);
      setSet((s) => ({ form, photos: [...s.photos, a] }));
    } catch (e) {
      onError(`${cs.uploadFailed} ${errorMessage(e)}`);
    } finally {
      setUploading(false);
    }
  }

  /** Takes an uploaded photo back off the site's form, then out of the message. */
  async function remove(a: UploadedAttachment) {
    if (!set.form) return;
    try {
      await db.attachments.delete(set.form, a.id);
      setSet((s) => ({ ...s, photos: s.photos.filter((y) => y.id !== a.id) }));
    } catch (e) {
      onError(`${cs.removePhotoFailed} ${errorMessage(e)}`);
    }
  }

  return {
    photos: set.photos,
    uploading,
    /** The form's hash, to send with the message when it carries photos. */
    attachmentHash: set.photos.length ? set.form?.attachmentHash : undefined,
    add,
    remove,
    /** Hands the photos over to a send and starts a fresh set (the next photo loads a new form). */
    take(): PhotoSet {
      setSet({ photos: [] });
      return set;
    },
    /** A send failed for sure: its photos come back (when nothing new was added meanwhile). */
    restore(s: PhotoSet) {
      setSet((cur) => (cur.photos.length ? cur : s));
    },
  };
}
