import { z } from 'zod';

/** Where orGHanize is running. Does not change while it does. */
export const installationSchema = z.object({
  /** A preview has no server. */
  environment: z.enum(['preview', 'staging', 'production']),
  /** The version that was released. Without it, the commit in the build is the version. */
  release: z.string().optional(),
});

export type Installation = z.infer<typeof installationSchema>;
