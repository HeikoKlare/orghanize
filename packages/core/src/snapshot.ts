import { z } from 'zod';

const humanReviewSummarySchema = z.object({
  state: z.enum(['changes-requested', 'approved', 'commented']),
  /** The people whose reviews led to the state. */
  reviewers: z.array(z.string().min(1)).min(1),
  /** Whether commits were pushed after the deciding review. */
  outdated: z.boolean(),
});

const copilotReviewSummarySchema = z.object({
  state: z.enum(['changes-recommended', 'human-review-required', 'approved', 'unrecognized']),
  /** Whether commits were pushed after the review. */
  outdated: z.boolean(),
});

const pullRequestSchema = z.object({
  number: z.int().positive(),
  title: z.string(),
  // Shown as a link, so other protocols such as javascript: must not get through.
  url: z.url({ protocol: /^https$/ }),
  /** `owner/name` */
  repository: z.string().regex(/^[^/]+\/[^/]+$/),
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
  pullRequests: z.array(pullRequestSchema),
});

export type CopilotReviewSummary = z.infer<typeof copilotReviewSummarySchema>;
export type HumanReviewSummary = z.infer<typeof humanReviewSummarySchema>;
export type PullRequest = z.infer<typeof pullRequestSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
