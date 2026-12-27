import { expect, test } from 'vitest';
import type { CopilotReview } from './review.ts';
import { summarizeCopilotReviews } from './summarize-copilot-reviews.ts';

const review = (
  day: number,
  state: CopilotReview['state'],
  commit: string | null = 'head',
): CopilotReview => ({
  state,
  commit,
  submittedAt: new Date(`2026-12-${String(day)}T12:00:00Z`),
});

test('without reviews there is no state', () => {
  expect(summarizeCopilotReviews([], 'head')).toBeNull();
});

test('the latest review counts, whatever the order', () => {
  const reviews = [review(10, 'changes-recommended'), review(11, 'approved')];
  const expected = { state: 'approved', outdated: false };
  expect(summarizeCopilotReviews(reviews, 'head')).toEqual(expected);
  expect(summarizeCopilotReviews(reviews.toReversed(), 'head')).toEqual(expected);
});

test('an unrecognised review is not replaced by an older one', () => {
  const reviews = [review(10, 'approved'), review(11, 'unrecognized')];
  expect(summarizeCopilotReviews(reviews, 'head')?.state).toBe('unrecognized');
});

test('commits after the latest review make it outdated', () => {
  const current = review(10, 'approved');
  expect(summarizeCopilotReviews([review(11, 'approved', 'older')], 'head')?.outdated).toBe(true);
  expect(summarizeCopilotReviews([review(11, 'approved', null)], 'head')?.outdated).toBe(true);
  expect(summarizeCopilotReviews([current, review(11, 'approved', 'older')], 'head')).toEqual({
    state: 'approved',
    outdated: true,
  });
});
