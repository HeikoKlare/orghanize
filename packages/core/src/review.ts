import type { CopilotReviewSummary } from './snapshot.ts';

/** One submitted review by a person other than the author of the pull request. */
export interface Review {
  reviewer: string;
  state: 'approved' | 'changes-requested' | 'commented' | 'dismissed';
  submittedAt: Date;
  /** The commit that was reviewed, or `null` if it no longer exists. */
  commit: string | null;
}

/** One submitted review by Copilot. */
export interface CopilotReview {
  state: CopilotReviewSummary['state'];
  submittedAt: Date;
  /** The commit that was reviewed, or `null` if it no longer exists. */
  commit: string | null;
}
