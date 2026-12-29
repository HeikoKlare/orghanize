import { z } from 'zod';
import { copilotReviewSummarySchema } from './reviews/copilot-review.ts';
import { humanReviewSummarySchema } from './reviews/human-review.ts';

const pullRequestSchema = z.object({
  number: z.int().positive(),
  title: z.string(),
  // Shown as a link, so other protocols such as javascript: must not get through.
  url: z.url({ protocol: /^https$/ }),
  /** `owner/name` */
  repository: z.string().regex(/^[^/]+\/[^/]+$/),
  repositoryIsFork: z.boolean(),
  createdAt: z.iso.datetime(),
  /** `null` for drafts */
  readySince: z.iso.datetime().nullable(),
  /** `null` if no review by a person counts */
  humanReview: humanReviewSummarySchema.nullable(),
  /** The latest review by Copilot, or `null` if there is none */
  copilotReview: copilotReviewSummarySchema.nullable(),
});

/** The pull requests of a user at a point in time. */
export const pullRequestSnapshotSchema = z.object({
  collectedAt: z.iso.datetime(),
  pullRequests: z.array(pullRequestSchema),
});

export type PullRequest = z.infer<typeof pullRequestSchema>;
export type PullRequestSnapshot = z.infer<typeof pullRequestSnapshotSchema>;
