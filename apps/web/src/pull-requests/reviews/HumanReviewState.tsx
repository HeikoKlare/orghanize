import type { HumanReviewSummary } from '@orghanize/core';
import { TextWithDetails } from '../../shared/TextWithDetails.tsx';
import styles from './HumanReviewState.module.css';
import { ReviewState } from './ReviewState.tsx';

const badges = {
  'changes-requested': { text: 'Changes requested', variant: 'danger' },
  approved: { text: 'Approved', variant: 'success' },
  commented: { text: 'Commented', variant: 'default' },
} as const;

/** What human reviewers said. Shows who said what on hover, tap or click. */
export function HumanReviewState({ review }: { review: HumanReviewSummary | null }) {
  if (!review) return <span className={styles.none}>None</span>;
  const details = review.reviewers.map(({ name, state }) => `${name}: ${badges[state].text}`);
  return (
    <TextWithDetails details={details.join('\n')}>
      <ReviewState {...badges[review.state]} outdated={review.outdated} />
    </TextWithDetails>
  );
}
