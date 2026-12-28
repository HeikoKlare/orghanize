import type { HumanReviewSummary } from '@orghanize/core';
import { Expandable } from '../../shared/Expandable.tsx';
import styles from './HumanReviewState.module.css';
import { ReviewState } from './ReviewState.tsx';

const badges = {
  'changes-requested': { text: 'Changes requested', variant: 'danger' },
  approved: { text: 'Approved', variant: 'success' },
  commented: { text: 'Commented', variant: 'default' },
} as const;

interface Props {
  review: HumanReviewSummary | null;
  floating: boolean;
}

/** What human reviewers said. Shows their names on hover, tap or click. */
export function HumanReviewState({ review, floating }: Props) {
  if (!review) return <span className={styles.none}>None</span>;
  return (
    <Expandable details={review.reviewers.join(', ')} floating={floating}>
      <ReviewState {...badges[review.state]} outdated={review.outdated} />
    </Expandable>
  );
}
