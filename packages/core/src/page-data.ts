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

const environmentSchema = z.enum(['staging', 'production']);

/** The collected data. */
export const snapshotSchema = z.object({
  collectedAt: z.iso.datetime(),
  /** Which installation the server is. Missing if there is no server, so in a preview */
  environment: environmentSchema.optional(),
  /** Whether a server is loading newer data, or failed to do so. Missing if neither is the case */
  status: z.enum(['loading', 'failed']).optional(),
  pullRequests: z.array(pullRequestSchema),
});

/** Why a server has no data. Strict, so that invalid data is not mistaken for missing data. */
const missingDataSchema = z.strictObject({
  environment: environmentSchema,
  /** `not-configured` means that it does not know the user or has no token. */
  status: z.enum(['loading', 'failed', 'not-configured']),
});

/** The contract between whoever collects the data and the web app. */
export const pageDataSchema = z.union([snapshotSchema, missingDataSchema]);

export type PageData = z.infer<typeof pageDataSchema>;
export type PullRequest = z.infer<typeof pullRequestSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
