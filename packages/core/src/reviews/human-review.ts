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
  /** The people whose reviews led to the state. */
  reviewers: z.array(z.string().min(1)).min(1),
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
  for (const state of humanReviewStates) {
    const deciding = [...latestOpinions, ...comments].filter((review) => review.state === state);
    if (deciding.length > 0) {
      return {
        state,
        reviewers: [...new Set(deciding.map(({ reviewer }) => reviewer))],
        outdated: deciding.every(({ commit }) => commit !== headCommit),
      };
    }
  }
  return null;
}
