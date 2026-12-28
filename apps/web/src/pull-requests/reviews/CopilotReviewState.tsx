import type { CopilotReviewSummary } from '@orghanize/core';
import { ReviewState } from './ReviewState.tsx';

const badges = {
  'changes-recommended': { text: 'Changes recommended', variant: 'attention' },
  'human-review-required': { text: 'Human review required', variant: 'accent' },
  approved: { text: 'Approval', variant: 'success' },
  unrecognized: { text: 'Unknown result', variant: 'secondary' },
} as const;

/** The result of the latest Copilot review. */
export function CopilotReviewState({ review }: { review: CopilotReviewSummary }) {
  return <ReviewState {...badges[review.state]} outdated={review.outdated} />;
}
