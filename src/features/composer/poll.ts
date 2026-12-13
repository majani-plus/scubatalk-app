import type { NewPoll } from 'scubatalk-client';

export type CloseUnits = NonNullable<NewPoll['closeAfter']>['units'];

/** The poll section of a new-thread draft. Numbers stay strings while typed (saved with the draft as they are). */
export type PollDraft = {
  question: string;
  answers: string[];
  /** How many answers a voter may pick. */
  limit: 'one' | 'some' | 'unlimited';
  /** With `limit: 'some'`. */
  maxVotes: string;
  changeVote: boolean;
  viewResultsUnvoted: boolean;
  publicVotes: boolean;
  close: boolean;
  closeLength: string;
  closeUnits: CloseUnits;
};

/** The site form's defaults: one choice, votes can change, results visible before voting, private votes, never closes. */
export const emptyPoll = (): PollDraft => ({
  question: '',
  answers: ['', ''],
  limit: 'one',
  maxVotes: '2',
  changeVote: true,
  viewResultsUnvoted: true,
  publicVotes: false,
  close: false,
  closeLength: '7',
  closeUnits: 'days',
});

/** ScubaBoard allows 10 answers; the form says how many when it loads. */
export const DEFAULT_MAX_ANSWERS = 10;

export type PollProblem = 'question' | 'answers' | 'tooManyAnswers' | 'duplicateAnswers' | 'maxVotes' | 'closeLength';

const filled = (p: PollDraft) => p.answers.map((a) => a.trim()).filter(Boolean);
const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);

/** What's wrong with the poll, first problem only; undefined when it can be sent. */
export function pollProblem(p: PollDraft, maxAnswers = DEFAULT_MAX_ANSWERS): PollProblem | undefined {
  const answers = filled(p);
  if (!p.question.trim()) return 'question';
  if (answers.length < 2) return 'answers';
  if (answers.length > maxAnswers) return 'tooManyAnswers';
  if (new Set(answers.map((a) => a.toLowerCase())).size < answers.length) return 'duplicateAnswers';
  if (p.limit === 'some') {
    const n = whole(p.maxVotes);
    if (!(n >= 2 && n <= answers.length)) return 'maxVotes';
  }
  if (p.close) {
    const n = whole(p.closeLength);
    if (!(n >= 1 && n <= 365)) return 'closeLength';
  }
  return undefined;
}

/** The poll as `threads.create` takes it (blank answers dropped). Check `pollProblem` first. */
export function toNewPoll(p: PollDraft): NewPoll {
  return {
    question: p.question.trim(),
    responses: filled(p),
    maxVotes: p.limit === 'unlimited' ? 'unlimited' : p.limit === 'some' ? whole(p.maxVotes) : 1,
    changeVote: p.changeVote,
    viewResultsUnvoted: p.viewResultsUnvoted,
    publicVotes: p.publicVotes,
    ...(p.close && { closeAfter: { length: whole(p.closeLength), units: p.closeUnits } }),
  };
}

/** Answers after removing row `i`: never fewer than two rows. */
export const removeAnswer = (answers: string[], i: number) =>
  answers.length > 2 ? answers.filter((_, j) => j !== i) : answers.map((a, j) => (j === i ? '' : a));

/** A saved draft's poll, filled out with defaults (older drafts, or fields added since). */
export const restorePoll = (saved: Partial<PollDraft> | undefined): PollDraft | undefined =>
  saved
    ? {
        ...emptyPoll(),
        ...saved,
        answers: saved.answers?.length ? saved.answers : ['', ''],
      }
    : undefined;
