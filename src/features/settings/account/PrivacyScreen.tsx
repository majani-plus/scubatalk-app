import type { PrivacySettings } from 'scubatalk-client';
import { useSettingsForm } from '@/sdk/account';
import { db } from '@/sdk/client';
import { ListGroup } from '@/ui';
import { ss } from '../strings';
import { AccountFormScreen, Choices, SwitchRow } from './AccountForm';

type Audience = keyof typeof ss.audience;
/** Choices the site offers for each setting (from its privacy form); direct messages can't be opened to guests. */
const audiences: Record<keyof typeof ss.privacyFields, Audience[]> = {
  allowViewProfile: ['everyone', 'members', 'followed', 'none'],
  allowReceiveNewsFeed: ['everyone', 'members', 'followed', 'none'],
  allowSendConversation: ['members', 'followed', 'none'],
  allowViewIdentities: ['everyone', 'members', 'followed', 'none'],
};

export function PrivacyScreen() {
  const form = useSettingsForm<PrivacySettings>(
    'privacy',
    (signal) => db.account.privacy.get({ signal }),
    (changes) => db.account.privacy.update(changes),
  );
  return (
    <AccountFormScreen title={ss.privacy} intro={ss.privacyIntro} form={form}>
      {(v) => (
        <>
          <ListGroup>
            <SwitchRow title={ss.online} value={v.visible} onChange={(visible) => form.set({ visible })} />
            <SwitchRow
              title={ss.activity}
              subtitle={ss.activityNote}
              value={v.activityVisible}
              onChange={(activityVisible) => form.set({ activityVisible })}
            />
            <SwitchRow
              title={ss.showDobDate}
              value={v.showDobDate}
              onChange={(showDobDate) => form.set({ showDobDate })}
            />
            {/* The site only shows the year alongside the day and month. */}
            {v.showDobDate && (
              <SwitchRow
                title={ss.showDobYear}
                subtitle={ss.showDobYearNote}
                value={v.showDobYear}
                onChange={(showDobYear) => form.set({ showDobYear })}
              />
            )}
          </ListGroup>
          {(Object.keys(audiences) as (keyof typeof audiences)[]).map((k) => (
            <Choices
              key={k}
              label={ss.privacyFields[k]}
              options={audiences[k].map((a) => ({ value: a, label: ss.audience[a] }))}
              value={v[k]}
              onChange={(a) => form.set({ [k]: a })}
            />
          ))}
        </>
      )}
    </AccountFormScreen>
  );
}
