import { z } from 'zod';
import { snapshotSchema } from './snapshot.ts';

/** What is known about the pull requests of a user at the moment, or why nothing is. */
export const pullRequestDataSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ready'), snapshot: snapshotSchema }),
  z.object({
    status: z.enum(['loading', 'failed']),
    /** The previous one. Missing if there is none yet */
    snapshot: snapshotSchema.optional(),
  }),
  /** Nobody has set up how to load them. */
  z.object({ status: z.literal('not-configured') }),
]);

export type PullRequestData = z.infer<typeof pullRequestDataSchema>;
