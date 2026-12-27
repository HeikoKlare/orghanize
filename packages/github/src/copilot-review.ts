import type { CopilotReviewSummary } from '@orghanize/core';
import { copilotReviewFormat } from './copilot-review-format.ts';

export interface CopilotReview {
  /** GitHub's own state. Copilot comments unless a repository lets it approve. */
  state: string;
  body: string;
}

/** Anything that does not have the known format exactly is not recognised, rather than guessed. */
export function recognizeCopilotState({
  state,
  body,
}: CopilotReview): CopilotReviewSummary['state'] {
  if (state === 'APPROVED') return 'approved';
  const { markers, titles, results } = copilotReviewFormat;
  const [marker = '', ...lines] = body.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (!markers.includes(marker)) return 'unrecognized';
  return results.get(lines.find((line) => !titles.includes(line))) ?? 'unrecognized';
}
