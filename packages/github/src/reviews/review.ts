import { z } from 'zod';

/** What is asked about each review, whoever wrote it. */
export const reviewFragment = `
  fragment review on PullRequestReview {
    author { __typename login }
    state
    body
    isCopilotCodeReview
    submittedAt
    commit { oid }
  }
`;

/** The states of submitted reviews. */
export const reviewStates = ['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED', 'DISMISSED'] as const;

/** A review as GitHub returns it. */
export const reviewSchema = z.object({
  // Accounts that no longer exist are missing.
  author: z.object({ __typename: z.string(), login: z.string() }).nullable(),
  state: z.enum(reviewStates),
  body: z.string(),
  isCopilotCodeReview: z.boolean(),
  submittedAt: z.iso.datetime().transform((text) => new Date(text)),
  commit: z.object({ oid: z.string() }).nullable(),
});

export type GithubReview = z.infer<typeof reviewSchema>;
