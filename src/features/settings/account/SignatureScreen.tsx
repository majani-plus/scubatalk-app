import { markdownToHtml } from 'scubatalk-client';
import { useSettingsForm } from '@/sdk/account';
import { db } from '@/sdk/client';
import { ss } from '../strings';
import { AccountFormScreen, MarkdownField } from './AccountForm';
import { htmlToMarkdown } from './markdown';

export function SignatureScreen() {
  const form = useSettingsForm(
    'signature',
    async (signal) => htmlToMarkdown(await db.account.signature.get({ signal })),
    async (changes, current) => {
      const md = changes.md ?? current.md;
      await db.account.signature.set(markdownToHtml(md));
      return { md, lossy: false };
    },
  );
  return (
    <AccountFormScreen title={ss.signature} intro={ss.signatureIntro} form={form}>
      {(v) => <MarkdownField label={ss.signature} value={v.md} lossy={v.lossy} onChange={(md) => form.set({ md })} />}
    </AccountFormScreen>
  );
}
