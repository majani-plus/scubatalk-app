import { alertKind, alertParts, dayLabel, groupByDay, isMessageAlert } from '../format';

const secs = (d: Date) => d.getTime() / 1000;

test('alert kind and bold target from real site sentences', () => {
  const quote = 'crofrog quoted your post in the thread Question Gas density limits (5.2 / 6.2 g/L): in or with?.';
  expect(alertKind(quote)).toBe('quote');
  expect(alertParts(quote, 'crofrog')).toEqual({
    actor: 'crofrog',
    middle: ' quoted your post in the thread ',
    target: 'Question Gas density limits (5.2 / 6.2 g/L): in or with?',
    end: '.',
  });

  const react = 'Pisa reacted to your post in the thread Diving with sharks with Like.';
  expect(alertKind(react)).toBe('reaction');
  expect(alertParts(react, 'Pisa')).toMatchObject({ target: 'Diving with sharks', end: ' with Like.' });

  const reply = 'David Carron replied to the thread Sidemount. There may be more posts after this.';
  expect(alertKind(reply)).toBe('reply');
  expect(alertParts(reply, 'David Carron')).toMatchObject({
    middle: ' replied to the thread ',
    target: 'Sidemount',
    end: '. There may be more posts after this.',
  });

  expect(alertParts('kelpie mentioned you in Gas density for trimix.', 'kelpie')).toMatchObject({
    middle: ' mentioned you in ',
    target: 'Gas density for trimix',
  });
  expect(alertKind('DrPatrickBless updated the resource CCR Diveplanner.')).toBe('other');
  expect(alertParts('DrPatrickBless updated the resource CCR Diveplanner.', 'DrPatrickBless').target).toBe(
    'CCR Diveplanner',
  );
  expect(alertKind('jborg is now following you.')).toBe('follow');

  // Unrecognised text and a missing actor come back whole, nothing bold.
  expect(alertParts('Something new happened', undefined)).toEqual({
    actor: '',
    middle: 'Something new happened',
    target: '',
    end: '',
  });
});

test('alerts about direct messages are told apart by their link', () => {
  const url = (path: string) => ({ url: `https://scubaboard.com/community/${path}` });
  expect(isMessageAlert(url('direct-messages/replies/123/'))).toBe(true);
  expect(isMessageAlert(url('conversations/messages/123/'))).toBe(true);
  expect(isMessageAlert(url('posts/123/'))).toBe(false);
  expect(isMessageAlert(url('threads/slow-direct-messages.5/'))).toBe(false);
  expect(isMessageAlert({})).toBe(false);
  expect(alertParts('dan reacted to your message in the direct message Dive plan with Like.', 'dan').target).toBe(
    'Dive plan',
  );
});

test('day labels and grouping use local days', () => {
  const now = new Date(2026, 10, 29, 10, 0).getTime();
  const today = secs(new Date(2026, 10, 29, 0, 5));
  const yesterday = secs(new Date(2026, 10, 28, 23, 55));
  const older = secs(new Date(2026, 10, 20, 12, 0));
  expect(dayLabel(today, undefined, now)).toBe('Today');
  expect(dayLabel(yesterday, undefined, now)).toBe('Yesterday');
  expect(dayLabel(older, undefined, now)).not.toMatch(/Today|Yesterday/);

  const groups = groupByDay([today, today - 60, undefined, yesterday, older], (x) => x);
  expect(groups.map((g) => g.items.length)).toEqual([3, 1, 1]);
});
