import type { IconName } from '@/ui';

/** `posts`: the feedback board posts it answers (feedback.scubatalk.app/p/<id>), linked so people see theirs. */
export type WhatsNewItem = { icon: IconName; title: string; text: string; posts?: number[] };

export const FEEDBACK_URL = 'https://feedback.scubatalk.app';
export const feedbackPostUrl = (id: number) => `${FEEDBACK_URL}/p/${id}`;

/**
 * What the What's New sheet lists after an update to `version` or later (and from Settings). A few lines in plain
 * words: what someone notices, not every fix (CHANGELOG.md has those). Each release that has something worth
 * telling replaces this; one with nothing to tell leaves it, and then updates to it show no sheet.
 */
export const WHATS_NEW: { version: string; items: WhatsNewItem[] } = {
  version: '1.1.4',
  items: [
    {
      icon: 'photo',
      title: 'Pictures and videos',
      text: 'Attached pictures and embedded videos show in posts, and avatars in the feed.',
      posts: [104, 105],
    },
    {
      icon: 'back',
      title: 'Android back button',
      text: 'Goes back a screen, and only leaves the app from the home screen.',
      posts: [107],
    },
    {
      icon: 'alerts',
      title: 'Clearer alerts',
      text: 'Unread alerts and messages stand out from the ones you’ve read.',
      posts: [102],
    },
    {
      icon: 'block',
      title: 'Blocked members',
      text: 'See who you’ve blocked and unblock them in Settings.',
      posts: [103],
    },
    {
      icon: 'link',
      title: 'Easier links',
      text: 'The link button selects the web address, so you can paste yours straight in.',
    },
    {
      icon: 'time',
      title: 'Resources awaiting approval',
      text: 'Resources you’ve shared show “Awaiting approval” until a moderator approves them.',
    },
    {
      icon: 'check',
      title: 'Smaller fixes',
      text: 'The reading line around the reply bar is even all the way round.',
      posts: [95],
    },
  ],
};
