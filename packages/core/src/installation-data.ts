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
    /** Whether a new snapshot is being loaded, or that failed */
    status: z.enum(['loading', 'failed']),
    /** The previous one. Missing if there is none yet */
    snapshot: snapshotSchema.optional(),
  }),
  z.object({
    environment: environmentSchema,
    /** Without its configuration, an installation cannot load any snapshot. */
    status: z.literal('not-configured'),
  }),
]);

export type InstallationData = z.infer<typeof installationDataSchema>;
