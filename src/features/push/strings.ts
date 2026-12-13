/** Push copy. Move into src/strings.ts (`s.push`) when wiring Settings. */
export const pushStrings = {
  title: 'Push notifications',
  promptTitle: 'Get notified of replies',
  turnOn: 'Turn on',
  notNow: 'Not now',
  description: 'Get quotes, mentions, replies and messages from ScubaBoard on this phone.',
  privacy:
    'Notifications are encrypted by ScubaBoard for this phone. The ScubaTalk relay passes them on but can’t read them.',
  denied: 'Notifications are off for ScubaTalk. Turn them on in your phone’s Settings.',
  openSettings: 'Open Settings',
  enableError: 'Couldn’t turn on push notifications. Try again.',
} as const;
