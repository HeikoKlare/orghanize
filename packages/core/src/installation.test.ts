import { expect, test } from 'vitest';
import { installationSchema } from './installation.ts';

test.each(['preview', 'staging', 'production'])('accepts the environment "%s"', (environment) => {
  expect(installationSchema.parse({ environment })).toEqual({ environment });
});

test.each([undefined, 'Production', '', null])('rejects the environment %j', (environment) => {
  expect(installationSchema.safeParse({ environment }).success).toBe(false);
});
