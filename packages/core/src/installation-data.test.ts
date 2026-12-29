import { expect, test } from 'vitest';
import { installationDataSchema } from './installation-data.ts';

const snapshot = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };

test.each(['preview', 'staging', 'production'])('accepts the environment "%s"', (environment) => {
  const data = { environment, snapshot };
  expect(installationDataSchema.parse(data)).toEqual(data);
});

test.each([undefined, 'Production', '', null])('rejects %j as the environment', (environment) => {
  expect(installationDataSchema.safeParse({ environment, snapshot }).success).toBe(false);
});

test.each([undefined, { ...snapshot, collectedAt: 'yesterday' }])(
  'rejects the snapshot %j',
  (invalid) => {
    const data = { environment: 'staging', snapshot: invalid };
    expect(installationDataSchema.safeParse(data).success).toBe(false);
  },
);
