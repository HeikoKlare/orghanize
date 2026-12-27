import type { CopilotReviewSummary } from '@orghanize/core';
import styles from './CopilotReviewState.module.css';

const labels = {
  'changes-recommended': 'Changes recommended',
  'human-review-required': 'Human review required',
  approved: 'Approval',
  unrecognized: 'Unknown result',
};

/** The result of the latest Copilot review. */
export function CopilotReviewState({ review }: { review: CopilotReviewSummary }) {
  return (
    <>
      <span className={styles[review.state]}>{labels[review.state]}</span>
      {review.outdated && <span className={styles.muted}>, outdated</span>}
    </>
  );
}
