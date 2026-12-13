import { markdownToHtml, type ProfileSettings } from 'scubatalk-client';
import { changed, useSettingsForm } from '@/sdk/account';
import { db } from '@/sdk/client';
import { TextField } from '@/ui';
import { ss } from '../strings';
import { AccountFormScreen, Choices, MarkdownField } from './AccountForm';
import { htmlToMarkdown } from './markdown';
import { nameBlankOption } from './options';
import { ProfilePhotos } from './ProfilePhotos';

type Field = ProfileSettings['customFields'][number];
type Profile = {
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
          location: c.location,
          website: c.website,
          // Only re-sent when edited, so formatting the app can't express is kept otherwise.
          aboutHtml: c.about === undefined ? undefined : markdownToHtml(c.about),
          customFields: c.custom && (changed(c.custom, current.custom) as Profile['custom']),
        }),
      ),
  );
  return (
    <AccountFormScreen title={ss.profile} intro={ss.profileIntro} form={form}>
      {(v) => (
        <>
          <ProfilePhotos />
          <TextField label={ss.location} value={v.location} onChangeText={(location) => form.set({ location })} />
          <TextField
            label={ss.website}
            value={v.website}
            onChangeText={(website) => form.set({ website })}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <MarkdownField
            label={ss.aboutYou}
            value={v.about}
            lossy={v.aboutLossy}
            onChange={(about) => form.set({ about })}
          />
          {v.fields.map((f) => (
            <CustomField
              key={f.id}
              field={f}
              value={v.custom[f.id] ?? f.value}
              onChange={(x) => form.set({ custom: { ...v.custom, [f.id]: x } })}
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
