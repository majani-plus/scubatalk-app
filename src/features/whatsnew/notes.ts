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
  version: '1.1.3',
  items: [
    {
      icon: 'new',
      title: 'New replies appear by themselves',
      text: "On a thread's last page, new posts show up without refreshing.",
      posts: [92],
    },
    {
      icon: 'forums',
      title: 'Similar threads',
      text: 'The end of a thread suggests related discussions.',
      posts: [98],
    },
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
      icon: 'check',
      title: 'Smaller fixes',
      text: 'Edits show right away and keep their quotes, and fewer timeouts on Android.',
      posts: [93, 94, 100],
    },
  ],
};
