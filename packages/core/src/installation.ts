import { z } from 'zod';

/** Where orGHanize is running. Does not change while it does. */
export const installationSchema = z.discriminatedUnion('environment', [
  /** A preview has no server. Both have the commit in the build as their version. */
  z.object({ environment: z.enum(['preview', 'staging']) }),
  /** Always runs a release, for example v0.1.0. */
  z.object({ environment: z.literal('production'), release: z.string().min(1) }),
]);

export type Installation = z.infer<typeof installationSchema>;
