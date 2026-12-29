import { z } from 'zod';
import { pullRequestSnapshotSchema } from './pull-request-snapshot.ts';

/** What is known about the pull requests of a user at the moment, or why nothing is. */
export const pullRequestSnapshotStateSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ready'), snapshot: pullRequestSnapshotSchema }),
  z.object({
    /** `not-configured` means that nobody has set up how to load them. */
    status: z.enum(['loading', 'failed', 'not-configured']),
  }),
]);

export type PullRequestSnapshotState = z.infer<typeof pullRequestSnapshotStateSchema>;
