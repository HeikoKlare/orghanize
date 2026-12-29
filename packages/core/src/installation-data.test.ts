import { expect, test } from 'vitest';
import { installationDataSchema } from './installation-data.ts';

const snapshot = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };

test.each(['preview', 'staging', 'production'])('accepts the environment "%s"', (environment) => {
  const data = { environment, status: 'ready', snapshot };
  expect(installationDataSchema.parse(data)).toEqual(data);
});

test.each(['loading', 'failed', 'not-configured'])('accepts "%s" without a snapshot', (status) => {
  const data = { environment: 'staging', status };
  expect(installationDataSchema.parse(data)).toEqual(data);
});

test.each(['loading', 'failed'])('accepts "%s" with the previous snapshot', (status) => {
  const data = { environment: 'staging', status, snapshot };
  expect(installationDataSchema.parse(data)).toEqual(data);
  const invalid = { ...data, snapshot: { ...snapshot, collectedAt: 'yesterday' } };
  expect(installationDataSchema.safeParse(invalid).success).toBe(false);
});

test.each([
  ['an unknown environment', { environment: 'Production', status: 'ready', snapshot }],
  ['a missing environment', { status: 'ready', snapshot }],
  ['an unknown status', { environment: 'staging', status: 'maybe', snapshot }],
  ['a missing status', { environment: 'staging', snapshot }],
  ['a missing snapshot', { environment: 'staging', status: 'ready' }],
  [
    'an invalid snapshot',
    {
      environment: 'staging',
      status: 'ready',
      snapshot: { ...snapshot, collectedAt: 'yesterday' },
    },
  ],
])('rejects %s', (_, data) => {
  expect(installationDataSchema.safeParse(data).success).toBe(false);
});
