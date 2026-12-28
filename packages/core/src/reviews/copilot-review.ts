import { z } from 'zod';

/** From what needs work to what tells nothing. The page sorts by this order. */
export const copilotReviewStates = [
  'changes-recommended',
  'human-review-required',
  'approved',
  'unrecognized',
] as const;

/** One submitted review by Copilot. */
export interface CopilotReview {
  state: (typeof copilotReviewStates)[number];
  submittedAt: Date;
  /** The commit that was reviewed, or `null` if it no longer exists. */
  commit: string | null;
}

export const copilotReviewSummarySchema = z.object({
  state: z.enum(copilotReviewStates),
  /** Whether commits were pushed after the review. */
  outdated: z.boolean(),
});

export type CopilotReviewSummary = z.infer<typeof copilotReviewSummarySchema>;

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
