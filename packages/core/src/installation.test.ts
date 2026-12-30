import { expect, test } from 'vitest';
import { installationSchema } from './installation.ts';

test.each(['preview', 'staging'])('accepts the environment "%s"', (environment) => {
  expect(installationSchema.parse({ environment })).toEqual({ environment });
});

test('accepts production with the version of its release', () => {
  const installation = { environment: 'production', release: 'v0.0.1' };
  expect(installationSchema.parse(installation)).toEqual(installation);
});

test.each([undefined, ''])('rejects production with the release %j', (release) => {
  expect(installationSchema.safeParse({ environment: 'production', release }).success).toBe(false);
});

test.each([undefined, 'Production', '', null])('rejects the environment %j', (environment) => {
  expect(installationSchema.safeParse({ environment }).success).toBe(false);
});
