import type { HumanReviewSummary } from '@orghanize/core';
import { Expandable } from '../../shared/Expandable.tsx';
import styles from './HumanReviewState.module.css';

const labels = {
  'changes-requested': 'Changes requested',
  approved: 'Approved',
  commented: 'Commented',
};

/** What human reviewers said. Shows their names on hover, tap or click. */
export function HumanReviewState({ review }: { review: HumanReviewSummary | null }) {
  if (!review) return <span className={styles.muted}>None</span>;
  const { state, reviewers, outdated } = review;
  return (
    <Expandable details={reviewers.join(', ')}>
      <span className={styles[state]}>{labels[state]}</span>
      {outdated && <span className={styles.muted}>, outdated</span>}
    </Expandable>
  );
}
