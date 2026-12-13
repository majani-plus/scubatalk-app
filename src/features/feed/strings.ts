/** Copy for the New tab. */
export const sf = {
  title: 'Feed',
  tabs: { unread: 'Unread', watched: 'Watched', new: 'All new', media: 'Media' },
  newPill: 'New',
  guest: {
    unread: 'Log in to see your unread threads',
    watched: 'Log in to see the threads you watch',
    text: 'Guests can read everything under All new and Media.',
    action: 'Log in',
  },
  empty: {
    unread: "You're all caught up",
    watched: "You're not watching any threads yet",
    new: 'Nothing new right now',
    media: 'No new media right now',
  },
  emptyText: 'Pull down to check again.',
  loadError: "Couldn't load this feed",
  media: 'Media',
} as const;
