import { emptyPoll, pollProblem, removeAnswer, restorePoll, toNewPoll } from '../poll';

const poll = (o: Partial<ReturnType<typeof emptyPoll>> = {}) => ({
  ...emptyPoll(),
  question: 'Wetsuit or drysuit?',
  answers: ['Wet', 'Dry', ''],
  ...o,
});

test('a poll needs a question and two answers', () => {
  expect(pollProblem(emptyPoll())).toBe('question');
  expect(pollProblem(poll({ answers: ['Wet', '  ', ''] }))).toBe('answers');
  expect(pollProblem(poll())).toBeUndefined();
});

test('answers stay within the site limit and are distinct', () => {
  expect(pollProblem(poll({ answers: ['a', 'b', 'c'] }), 2)).toBe('tooManyAnswers');
  expect(pollProblem(poll({ answers: ['Wet', ' wet '] }))).toBe('duplicateAnswers');
});

test('"up to n" choices is 2..answers, a whole number', () => {
  expect(pollProblem(poll({ limit: 'some', maxVotes: '2' }))).toBeUndefined();
  expect(pollProblem(poll({ limit: 'some', maxVotes: '3' }))).toBe('maxVotes');
  expect(pollProblem(poll({ limit: 'some', maxVotes: '1' }))).toBe('maxVotes');
  expect(pollProblem(poll({ limit: 'some', maxVotes: '2.5' }))).toBe('maxVotes');
});

test('closing after 1..365 units', () => {
  expect(pollProblem(poll({ close: true, closeLength: '0' }))).toBe('closeLength');
  expect(pollProblem(poll({ close: true, closeLength: '366' }))).toBe('closeLength');
  expect(pollProblem(poll({ close: true, closeLength: '' }))).toBe('closeLength');
  expect(pollProblem(poll({ close: true, closeLength: '12' }))).toBeUndefined();
  // Off: the length doesn't matter.
  expect(pollProblem(poll({ close: false, closeLength: '' }))).toBeUndefined();
});

test('maps to the SDK poll, dropping blank answers', () => {
  expect(toNewPoll(poll())).toEqual({
    question: 'Wetsuit or drysuit?',
    responses: ['Wet', 'Dry'],
    maxVotes: 1,
    changeVote: true,
    viewResultsUnvoted: true,
    publicVotes: false,
  });
  expect(
    toNewPoll(
      poll({
        limit: 'some',
        maxVotes: '2',
        publicVotes: true,
        close: true,
        closeLength: '3',
        closeUnits: 'weeks',
      }),
    ),
  ).toMatchObject({
    maxVotes: 2,
    publicVotes: true,
    closeAfter: { length: 3, units: 'weeks' },
  });
  expect(toNewPoll(poll({ limit: 'unlimited' })).maxVotes).toBe('unlimited');
});

test('removing an answer keeps two rows', () => {
  expect(removeAnswer(['a', 'b', 'c'], 1)).toEqual(['a', 'c']);
  expect(removeAnswer(['a', 'b'], 0)).toEqual(['', 'b']);
});

test('restores older drafts with defaults', () => {
  expect(restorePoll(undefined)).toBeUndefined();
  expect(restorePoll({ question: 'Q' })).toEqual({
    ...emptyPoll(),
    question: 'Q',
  });
});
