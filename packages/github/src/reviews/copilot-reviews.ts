import type { CopilotReview } from '@orghanize/core';
import { copilotReviewFormat } from './copilot-review-format.ts';
import type { GithubReview } from './review.ts';

/**
 * Reads the result of a Copilot review from GitHub's own state and the text. Copilot comments
 * unless a repository lets it approve. A text that does not have the known format exactly is not
 * recognised, rather than guessed.
 */
export function recognizeCopilotState(state: string, body: string): CopilotReview['state'] {
  if (state === 'APPROVED') return 'approved';
  const { markers, titles, results } = copilotReviewFormat;
  const [marker = '', ...lines] = body.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (!markers.includes(marker)) return 'unrecognized';
  return results.get(lines.find((line) => !titles.includes(line))) ?? 'unrecognized';
}

/** Keeps only reviews by Copilot and reads their results. */
export function toCopilotReviews(reviews: GithubReview[]) {
  return reviews
    .filter(({ isCopilotCodeReview }) => isCopilotCodeReview)
    .map(({ state, body, submittedAt, commit }): CopilotReview => ({
      state: recognizeCopilotState(state, body),
      submittedAt,
      commit: commit?.oid ?? null,
    }));
}
