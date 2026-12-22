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
  version: '1.2.0',
  items: [
    {
      icon: 'me',
      title: 'A tidier Me tab',
      text: 'Your posts and threads, bookmarks and followers are right on the Me tab, with Settings, Help and About. The media gallery and resources are on Forums.',
    },
    {
      icon: 'markRead',
      title: 'Mark all read',
      text: 'Clear the Unread tab in one go.',
    },
    {
      icon: 'search',
      title: 'Search by member',
      text: 'A Search button, and name suggestions under “Posted by”.',
    },
    {
      icon: 'down',
      title: 'Clearer downloads',
      text: 'Resource downloads show the file’s name and size first, then a progress bar you can cancel.',
    },
    {
      icon: 'offline',
      title: 'Connects on more networks',
      text: 'ScubaTalk reaches ScubaBoard on mobile networks where its IPv6 address hangs. Having trouble? Me › App settings › Connection test.',
      posts: [100],
    },
    {
      icon: 'link',
      title: 'Open ScubaBoard links here',
      text: 'Links to ScubaBoard from email, messages or the browser can open in ScubaTalk: Me › App settings.',
      android: true,
    },
    {
      icon: 'preview',
      title: 'Hiding posts',
      text: 'Showing a post you hid unhides it for good, and Hide works after Show.',
      posts: [108],
    },
  ],
};
