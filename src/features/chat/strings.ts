import { ago } from '@/lib/format';

/** "5 minutes ago", "6 days ago"; older than a week, the date. `ts` is Unix seconds. */
export function when(ts: number, now = Date.now()) {
  const a = ago(ts, now);
  if (a === 'now') return 'just now';
  const m = a.match(/^(\d+)([mhd])$/);
  if (!m) return `on ${a}`;
  const n = Number(m[1]);
  const unit = { m: 'minute', h: 'hour', d: 'day' }[m[2] as 'm' | 'h' | 'd'];
  return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
}

export const sChat = {
  title: 'General chit-chat',
  entryHint: 'Opens the site chat',
  lastMessage: (ts: number) => `Last message ${when(ts)}`,
  quiet: 'A quiet room. Say hello.',
  public: 'Messages here are public: anyone with a ScubaBoard account can read them.',
  loadError: "Couldn't load the chat",
  emptyTitle: 'No messages yet',
  emptyText: 'The room is quiet. Messages show up here as people write them.',
  guestTitle: 'Log in to join the chat',
  guestText: 'The ScubaBoard chat is for members.',
  login: 'Log in',
  readOnly: "You can read this room but can't write in it.",
  you: 'You',
  blocked: 'Message from a member you blocked.',
  filtered: 'Message hidden by your keyword filter.',
  show: 'Show',
  broken: "This message couldn't be displayed.",
  field: 'Write a public message',
  sendMessage: 'Send',
  sendWait: (n: number) => `Send, available in ${n} seconds`,
  sending: 'Sending…',
  notSent: 'Not sent.',
  maybeSent: 'Might have sent. Wait a moment before sending again.',
  sendsIn: (n: number) => `Sends in ${n} s`,
  flood: (n: number) => `ScubaBoard asks you to wait ${n} seconds between messages.`,
  retry: 'Retry',
  remove: 'Remove',
  loadOlder: 'Load older messages',
  likes: (n: number) => (n === 1 ? '1 like' : `${n} likes`),
  liked: 'You liked this',
  actionsHint: 'Long press for options',
  // Message options
  like: 'Like',
  unlike: 'Unlike',
  copy: 'Copy text',
  report: 'Report',
  cancel: 'Cancel',
  likeFailed: "Couldn't change the like. Try again.",
  // Report sheet
  reportTitle: 'Report message',
  reportHelp: 'Tell the moderators what is wrong with this message.',
  reason: 'Reason',
  reasonPlaceholder: 'Spam, abuse, …',
  needReason: 'Add a reason.',
  send: 'Send report',
  reported: 'Thanks. The moderators will take a look.',
  done: 'Done',
  // Who's here
  here: (n: number) => `${n} here`,
  hereLabel: (n: number) => `${n} ${n === 1 ? 'member' : 'members'} in the room. Show who`,
  hereTitle: 'In the room',
  hereNote: 'You appear here for 30 minutes after you post.',
  hereEmpty: 'Nobody has posted in the last half hour.',
  active: 'Active',
  idle: 'Idle',
  activeAgo: (ts: number) => `Last active ${when(ts)}`,
} as const;
