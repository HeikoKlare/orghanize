import type { CopilotReview } from './review.ts';
import type { CopilotReviewSummary } from './snapshot.ts';

/** The state of the latest review, or `null` if there is none. */
export function summarizeCopilotReviews(
  reviews: CopilotReview[],
  headCommit: string,
): CopilotReviewSummary | null {
  const latest = reviews
    .toSorted((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime())
    .at(-1);
  return latest ? { state: latest.state, outdated: latest.commit !== headCommit } : null;
}
