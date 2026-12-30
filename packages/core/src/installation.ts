import { z } from 'zod';

/** Where orGHanize is running. Does not change while it does. */
export const installationSchema = z.object({
  /** A preview has no server. */
  environment: z.enum(['preview', 'staging', 'production']),
});

export type Installation = z.infer<typeof installationSchema>;
