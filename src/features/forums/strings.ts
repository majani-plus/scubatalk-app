/** Copy for the forum Watch sheet. ScubaBoard's forum watch offers "new threads" or no notifications only. */
export const sw = {
  title: 'Watch forum',
  intro: 'Watched forums are listed under Watched. Choose how you hear about them.',
  notify: 'Notify me',
  newThreads: 'About new threads',
  newThreadsText: 'When someone starts a thread here.',
  none: "Don't notify",
  noneText: 'Just keep it in your watched list.',
  alerts: 'Alerts',
  alertsText: 'In the app and on the site.',
  email: 'Emails',
  emailText: 'To your ScubaBoard email address.',
  watch: 'Watch',
  save: 'Save',
  stop: 'Stop watching',
  cancel: 'Cancel',
  watching: (how: string) => `Watching: ${how}`,
} as const;
