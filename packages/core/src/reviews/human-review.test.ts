import { expect, test } from 'vitest';
import { summarizeHumanReviews, type HumanReview } from './human-review.ts';

/** Reviews of the latest commit, each submitted one day after the previous one. */
const reviews = (
  ...list: [reviewer: string, state: HumanReview['state'], commit?: string | null][]
) =>
  list.map(([reviewer, state, commit = 'head'], index) => ({
    reviewer,
    state,
    commit,
    submittedAt: new Date(`2026-12-${String(index + 10)}T12:00:00Z`),
  }));

const summarize = (...list: Parameters<typeof reviews>) =>
  summarizeHumanReviews(reviews(...list), 'head');

test('without reviews there is no state', () => {
  expect(summarize()).toBeNull();
});

test.each(['approved', 'changes-requested', 'commented'] as const)(
  'a single review decides the state: %s',
  (state) => {
    expect(summarize(['ann', state])).toEqual({
      state,
      reviewers: [{ name: 'ann', state }],
      outdated: false,
    });
  },
);

test('one change request outweighs any approval, whichever came first', () => {
  expect(
    summarize(['ann', 'approved'], ['bob', 'changes-requested'], ['cem', 'approved'])?.state,
  ).toBe('changes-requested');
});

test('an approval outweighs comments', () => {
  expect(summarize(['ann', 'approved'], ['bob', 'commented'])?.state).toBe('approved');
});

test.each([
  ['approved', 'changes-requested'],
  ['changes-requested', 'approved'],
] as const)('of one person, only the latest counts: first %s, then %s', (first, second) => {
  const list = reviews(['ann', first], ['ann', second]);
  expect(summarizeHumanReviews(list, 'head')?.state).toBe(second);
  expect(summarizeHumanReviews(list.toReversed(), 'head')?.state).toBe(second);
});

test('a later comment does not replace the approval of the same person', () => {
  expect(summarize(['ann', 'approved'], ['ann', 'commented'])?.state).toBe('approved');
});

test('a dismissed review does not count', () => {
  expect(summarize(['ann', 'dismissed'])).toBeNull();
  expect(summarize(['ann', 'approved'], ['bob', 'dismissed'])?.state).toBe('approved');
});

test('a dismissed review does not bring back an older one of the same person', () => {
  expect(summarize(['ann', 'approved'], ['ann', 'dismissed'])).toBeNull();
});

test('a comment counts if the same person has a dismissed review', () => {
  expect(summarize(['ann', 'commented'], ['ann', 'dismissed'])?.state).toBe('commented');
});

/** The reviewers as text, for example "ann: approved". */
const reviewersOf = (...list: Parameters<typeof reviews>) =>
  summarize(...list)?.reviewers.map(({ name, state }) => `${name}: ${state}`);

test('lists everyone whose review counts with their own state, the deciding ones first', () => {
  expect(
    reviewersOf(
      ['dan', 'commented'],
      ['bob', 'approved'],
      ['ann', 'approved'],
      ['cem', 'changes-requested'],
    ),
  ).toEqual(['cem: changes-requested', 'bob: approved', 'ann: approved', 'dan: commented']);
});

test('lists each person once, with their latest approval or change request', () => {
  expect(
    reviewersOf(
      ['ann', 'commented'],
      ['ann', 'changes-requested'],
      ['bob', 'approved'],
      ['ann', 'approved'],
      ['bob', 'changes-requested'],
      ['ann', 'commented'],
    ),
  ).toEqual(['bob: changes-requested', 'ann: approved']);
});

test('lists people who only commented once, in the order of their first comments', () => {
  expect(reviewersOf(['bob', 'commented'], ['ann', 'commented'], ['bob', 'commented'])).toEqual([
    'bob: commented',
    'ann: commented',
  ]);
});

test('does not list people with only dismissed reviews', () => {
  expect(
    reviewersOf(
      ['ann', 'approved'],
      ['bob', 'approved'],
      ['bob', 'dismissed'],
      ['cem', 'dismissed'],
    ),
  ).toEqual(['ann: approved']);
});

test('lists people with a comment and a dismissed review as commented', () => {
  expect(reviewersOf(['ann', 'approved'], ['bob', 'commented'], ['bob', 'dismissed'])).toEqual([
    'ann: approved',
    'bob: commented',
  ]);
});

test('of several comments, one for the current commits is enough to keep the state current', () => {
  expect(summarize(['ann', 'commented'], ['ann', 'commented', 'older'])?.outdated).toBe(false);
});

test.each(['approved', 'changes-requested', 'commented'] as const)(
  'commits after the deciding review make it outdated: %s',
  (state) => {
    expect(summarize(['ann', state, 'older'])?.outdated).toBe(true);
    expect(summarize(['ann', state, null])?.outdated).toBe(true);
  },
);

test('the state is outdated only if every review behind it is', () => {
  expect(summarize(['ann', 'approved', 'older'], ['bob', 'approved'])?.outdated).toBe(false);
  expect(summarize(['ann', 'approved'], ['bob', 'approved', 'older'])?.outdated).toBe(false);
  expect(summarize(['ann', 'approved', 'older'], ['bob', 'approved', 'old'])?.outdated).toBe(true);
});

test('a review that does not decide the state does not affect whether it is outdated', () => {
  expect(
    summarize(['ann', 'changes-requested', 'older'], ['bob', 'approved'], ['cem', 'commented']),
  ).toMatchObject({ state: 'changes-requested', outdated: true });
});
