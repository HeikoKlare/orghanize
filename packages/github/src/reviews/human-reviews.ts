import type { HumanReview } from '@orghanize/core';
import type { GithubReview } from './review.ts';

const states = {
  APPROVED: 'approved',
  CHANGES_REQUESTED: 'changes-requested',
  COMMENTED: 'commented',
  DISMISSED: 'dismissed',
} as const;

/** Keeps only reviews by people other than the author of the pull request. */
export function toHumanReviews(reviews: GithubReview[], pullRequestAuthor: string) {
  return reviews.flatMap(({ author, state, submittedAt, commit }): HumanReview[] =>
    author?.__typename === 'User' && author.login !== pullRequestAuthor
      ? [
          {
            reviewer: author.login,
            state: states[state],
            submittedAt,
            commit: commit?.oid ?? null,
          },
        ]
      : [],
  );
}
