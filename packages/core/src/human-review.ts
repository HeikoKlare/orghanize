import type { HumanReview } from './snapshot.ts';

/** One submitted review by a person other than the author of the pull request. */
export interface Review {
  reviewer: string;
  state: 'approved' | 'changes-requested' | 'commented' | 'dismissed';
  submittedAt: string;
  /** The commit that was reviewed, or `null` if it no longer exists. */
  commit: string | null;
}

/** The first of these that any reviewer has decides. */
const priority = ['changes-requested', 'approved', 'commented'] as const;

/** Combines all reviews into one state, or `null` if none of them counts. */
export function summarizeHumanReviews(reviews: Review[], headCommit: string): HumanReview | null {
  const oldestFirst = reviews.toSorted(
    (a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt),
  );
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
