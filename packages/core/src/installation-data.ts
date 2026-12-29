import { z } from 'zod';
import { snapshotSchema } from './snapshot.ts';

/** What an installation of orGHanize knows. The format in which it passes that on. */
export const installationDataSchema = z.object({
  /** A preview has no server. */
  environment: z.enum(['preview', 'staging', 'production']),
  snapshot: snapshotSchema,
});

export type InstallationData = z.infer<typeof installationDataSchema>;
