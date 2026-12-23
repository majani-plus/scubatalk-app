import { markdownToHtml, type ProfileSettings } from 'scubatalk-sdk';
import { su } from '@/features/support/strings';
import { changed, useSettingsForm } from '@/sdk/account';
import { db } from '@/sdk/client';
import { TextField } from '@/ui';
import { ss } from '../strings';
import { AccountFormScreen, Choices, MarkdownField } from './AccountForm';
import { htmlToMarkdown } from './markdown';
import { nameBlankOption } from './options';
import { ProfilePhotos, usePhotoDraft } from './ProfilePhotos';

type Field = ProfileSettings['customFields'][number];
type Profile = {
  /** Only when ScubaBoard lets the member choose one (supporters). */
  customTitle?: string;
  location: string;
  website: string;
  about: string;
  aboutLossy: boolean;
  /** Field definitions (labels, types, options); never edited. */
  fields: Field[];
  custom: Record<string, string | string[]>;
};

const TEXT_TYPES = new Set(['text', 'textarea', 'url', 'email', 'number', 'tel']);

const toForm = (p: ProfileSettings): Profile => {
  const about = htmlToMarkdown(p.aboutHtml);
  return {
    customTitle: p.customTitle,
    location: p.location,
    website: p.website,
    about: about.md,
    aboutLossy: about.lossy,
    fields: p.customFields,
    custom: Object.fromEntries(p.customFields.map((f) => [f.id, f.value])),
  };
};

export function ProfileSettingsScreen() {
  const form = useSettingsForm<Profile>(
    'profile',
    async (signal) => toForm(await db.account.profile.get({ signal })),
    async (c, current) =>
      toForm(
        await db.account.profile.update({
          customTitle: c.customTitle,
          location: c.location,
          website: c.website,
          // Only re-sent when edited, so formatting the app can't express is kept otherwise.
          aboutHtml: c.about === undefined ? undefined : markdownToHtml(c.about),
          customFields: c.custom && (changed(c.custom, current.custom) as Profile['custom']),
        }),
      ),
  );
  // Photos wait for Save too: they go first, and a failed upload keeps everything open to retry.
  const photos = usePhotoDraft();
  const all = {
    ...form,
    set: (patch: Partial<Profile>) => {
      photos.clearStatus();
      form.set(patch);
    },
    dirty: form.dirty || photos.dirty,
    saving: form.saving || !!photos.progress,
    saved: (form.saved || photos.done) && !photos.error,
    error: photos.error ?? form.error,
    save: async () => {
      if (photos.dirty && !(await photos.apply())) return;
      if (form.dirty) form.save();
    },
  };
  return (
    <AccountFormScreen title={ss.editProfile} intro={ss.profileIntro} form={all} progress={photos.progress}>
      {(v) => (
        <>
          <ProfilePhotos photos={photos} />
          {v.customTitle !== undefined && (
            <TextField
              label={su.customTitle}
              value={v.customTitle}
              onChangeText={(customTitle) => all.set({ customTitle })}
            />
          )}
          <TextField label={ss.location} value={v.location} onChangeText={(location) => all.set({ location })} />
          <TextField
            label={ss.website}
            value={v.website}
            onChangeText={(website) => all.set({ website })}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <MarkdownField
            label={ss.aboutYou}
            value={v.about}
            lossy={v.aboutLossy}
            onChange={(about) => all.set({ about })}
          />
          {v.fields.map((f) => (
            <CustomField
              key={f.id}
              field={f}
              value={v.custom[f.id] ?? f.value}
              onChange={(x) => all.set({ custom: { ...v.custom, [f.id]: x } })}
            />
          ))}
        </>
      )}
    </AccountFormScreen>
  );
}

/** Dive history, certification level and the like, drawn from the site's own field definitions. */
function CustomField({
  field: f,
  value,
  onChange,
}: {
  field: Field;
  value: string | string[];
  onChange: (v: string | string[]) => void;
}) {
  const label = f.label || f.id;
  if (f.options?.length)
    return (
      <Choices label={label} options={nameBlankOption(f.options, ss.notSpecified)} value={value} onChange={onChange} />
    );
  if (!TEXT_TYPES.has(f.type) || Array.isArray(value)) return null; // unknown kinds stay untouched on the site
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChange}
      multiline={f.type === 'textarea'}
      keyboardType={f.type === 'number' ? 'number-pad' : f.type === 'email' ? 'email-address' : 'default'}
    />
  );
}
