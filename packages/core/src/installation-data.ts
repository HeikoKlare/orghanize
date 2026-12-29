import { z } from 'zod';
import { snapshotSchema } from './snapshot.ts';

/** A preview has no server. */
const environmentSchema = z.enum(['preview', 'staging', 'production']);

/** What an installation of orGHanize knows. The format in which it passes that on. */
export const installationDataSchema = z.discriminatedUnion('status', [
  z.object({
    environment: environmentSchema,
    status: z.literal('ready'),
    snapshot: snapshotSchema,
  }),
  z.object({
    environment: environmentSchema,
    /** Why there is no snapshot. Without its configuration, an installation cannot load any. */
    status: z.enum(['loading', 'failed', 'not-configured']),
  }),
]);

export type InstallationData = z.infer<typeof installationDataSchema>;
