import { z } from 'zod';

/** The first of these that any reviewer has decides. The page sorts by the same order. */
export const humanReviewStates = ['changes-requested', 'approved', 'commented'] as const;

/** One submitted review by a person other than the author of the pull request. */
export interface HumanReview {
  reviewer: string;
  state: (typeof humanReviewStates)[number] | 'dismissed';
  submittedAt: Date;
  /** The commit that was reviewed, or `null` if it no longer exists. */
  commit: string | null;
}

export const humanReviewSummarySchema = z.object({
  state: z.enum(humanReviewStates),
  /** Everyone whose review counts, once each. Those whose reviews led to the state come first. */
  reviewers: z
    .array(z.object({ name: z.string().min(1), state: z.enum(humanReviewStates) }))
    .min(1),
  /** Whether commits were pushed after the deciding review. */
  outdated: z.boolean(),
});

export type HumanReviewSummary = z.infer<typeof humanReviewSummarySchema>;

/** Combines all reviews into one state, or `null` if none of them counts. */
export function summarizeHumanReviews(
  reviews: HumanReview[],
  headCommit: string,
): HumanReviewSummary | null {
  const oldestFirst = reviews.toSorted((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
  const comments = oldestFirst.filter(({ state }) => state === 'commented');
  // Dismissed reviews also replace older ones, which would otherwise count again.
  const latestOpinions = oldestFirst.filter(
    ({ reviewer, state }, index) =>
      state !== 'commented' &&
      !oldestFirst
        .slice(index + 1)
        .some((later) => later.reviewer === reviewer && later.state !== 'commented'),
  );
  const counting = humanReviewStates.flatMap((state) =>
    [...latestOpinions, ...comments]
      .filter((review) => review.state === state)
      .map(({ reviewer, commit }) => ({ name: reviewer, state, commit })),
  );
  const state = counting[0]?.state;
  if (!state) return null;
  return {
    state,
    // Comments come last, so they only stand for people without an opinion.
    reviewers: counting
      .filter(({ name }, index) => counting.findIndex((other) => other.name === name) === index)
      .map(({ name, state }) => ({ name, state })),
    outdated: counting
      .filter((review) => review.state === state)
      .every(({ commit }) => commit !== headCommit),
  };
}
