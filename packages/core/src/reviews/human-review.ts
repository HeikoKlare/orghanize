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
  const counting = [...latestOpinions, ...comments];
  // The states are ordered by priority, so the first one that anyone has decides.
  const state = humanReviewStates.find((state) =>
    counting.some((review) => review.state === state),
  );
  if (!state) return null;
  const deciding = counting.filter((review) => review.state === state);
  return {
    state,
    reviewers: listReviewers(counting),
    outdated: deciding.every(({ commit }) => commit !== headCommit),
  };
}

/** Lists each person once with their strongest state, in the order of the states. */
function listReviewers(reviews: HumanReview[]): HumanReviewSummary['reviewers'] {
  const byState = humanReviewStates.flatMap((state) =>
    reviews
      .filter((review) => review.state === state)
      .map(({ reviewer }) => ({ name: reviewer, state })),
  );
  // Whoever has an opinion and also commented is in the list twice, with the opinion first.
  return byState.filter(
    ({ name }, index) => byState.findIndex((other) => other.name === name) === index,
  );
}
