import type { HumanReview } from './review.ts';
import type { HumanReviewSummary } from './snapshot.ts';

/** The first of these that any reviewer has decides. */
const priority = ['changes-requested', 'approved', 'commented'] as const;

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
  for (const state of priority) {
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
