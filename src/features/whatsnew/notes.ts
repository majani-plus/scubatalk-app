import type { IconName } from '@/ui';

/**
 * `posts`: the feedback board posts it answers (feedback.scubatalk.app/p/<id>), linked so people see theirs.
 * `android`: only on Android.
 */
export type WhatsNewItem = { icon: IconName; title: string; text: string; posts?: number[]; android?: true };

export const FEEDBACK_URL = 'https://feedback.scubatalk.app';
export const feedbackPostUrl = (id: number) => `${FEEDBACK_URL}/p/${id}`;

/**
 * What the What's New sheet lists after an update to `version` or later (and from Settings). A few lines in plain
 * words: what someone notices, not every fix (CHANGELOG.md has those). Each release that has something worth
 * telling replaces this; one with nothing to tell leaves it, and then updates to it show no sheet.
 */
export const WHATS_NEW: { version: string; items: WhatsNewItem[] } = {
  version: '1.3.0',
  items: [
    {
      icon: 'messages',
      title: 'Better direct messages',
      text: 'React to a message, see new ones arrive while you read, and start at the newest. The text box now matches threads and suggests members when you type @.',
      posts: [115, 116, 117],
    },
    {
      icon: 'alerts',
      title: 'Tidier notifications',
      text: 'They go away once you’ve read what they’re about. After you tap one, Back goes to Messages or Alerts. Alerts about messages are now in Messages › Alerts.',
    },
    {
      icon: 'time',
      title: 'Sends when it’s allowed',
      text: 'ScubaBoard asks for a short wait between messages. ScubaTalk counts it down, then sends for you.',
    },
    {
      icon: 'star',
      title: 'Supporters and staff',
      text: 'Supporting members have a star on their avatar, and ScubaBoard’s staff a shield.',
    },
    {
      icon: 'like',
      title: 'Support ScubaBoard',
      text: 'See what supporting members get, and join, from the Me tab.',
    },
    {
      icon: 'info',
      title: 'ScubaBoard’s ads',
      text: 'The businesses that help keep the forum running now show here too, as on the website. No pop-ups, and ScubaTalk earns nothing from them.',
    },
  ],
};
