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

/** The contract between whoever collects the data and the web app. */
export const snapshotSchema = z.object({
  collectedAt: z.iso.datetime(),
  /** Which installation the server is. Missing if there is no server, so in a preview */
  environment: z.enum(['staging', 'production']).optional(),
  /** Whether the server can load the pull requests again. It cannot without a token */
  canRefresh: z.boolean().optional(),
  /** Whether the server is loading them at the moment, so that newer ones follow soon */
  isRefreshing: z.boolean().optional(),
  pullRequests: z.array(pullRequestSchema),
});

export type PullRequest = z.infer<typeof pullRequestSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
