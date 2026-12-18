/** Thread copy added with the edit, watch-email and reaction-count features (the rest is in `@/strings` → `st.thread`). */
export const sThread = {
  // Who reacted
  reactionsFurther: 'None of these on the loaded pages. Show more to keep looking.',
  // Quote taps
  loadingEarlier: 'Loading earlier posts…',
  backTo: (n: number) => `Back to #${n}`,
  backToLabel: (n: number) => `Back to post ${n}, where you were reading`,
  // Opening
  jumpNew: (n: number) => `Jump to new (${n})`,
  jumpNewLabel: (n: number) => `Jump to ${n} new ${n === 1 ? 'post' : 'posts'}`,
  // After the last post
  similarThreads: 'Similar threads',
  // Posts that arrived while the thread was open
  livePosts: (n: number) => (n === 1 ? 'New post' : `New posts (${n})`),
  livePostsLabel: (n: number) => (n === 1 ? 'Show the new post' : `Show ${n} new posts`),
  // Header menu
  threadOptions: 'Thread options',
  editThread: 'Edit title and prefix',
  // Watch
  watchOptions: 'Watch options',
  watchAlerts: 'Watch (alerts only)',
  watchEmail: 'Watch and email me',
  emailOn: 'Also email me',
  emailOff: 'Stop emailing me',
  unwatch: 'Stop watching',
  watchingEmail: 'Watching · email',
  // Edit sheet (route)
  editTitle: 'Edit thread',
  title: 'Title',
  prefix: 'Prefix',
  noPrefix: 'No prefix',
  save: 'Save',
  cancel: 'Cancel',
  loading: 'Loading the thread details',
  loadFailed: "Couldn't load the thread's details.",
  retry: 'Try again',
  needTitle: 'Add a title.',
  saveFailed: "Couldn't save the thread.",
} as const;
