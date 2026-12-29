import { expect, test } from 'vitest';
import { pullRequestSnapshotStateSchema } from './pull-request-snapshot-state.ts';

const snapshot = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };

test('accepts a snapshot that is ready', () => {
  const data = { status: 'ready', snapshot };
  expect(pullRequestSnapshotStateSchema.parse(data)).toEqual(data);
});

test.each(['loading', 'failed', 'not-configured'])('accepts "%s" without a snapshot', (status) => {
  expect(pullRequestSnapshotStateSchema.parse({ status })).toEqual({ status });
});

test.each(['loading', 'failed'])('accepts "%s" with the previous snapshot', (status) => {
  expect(pullRequestSnapshotStateSchema.parse({ status, snapshot })).toEqual({ status, snapshot });
});

test.each([
  ['an unknown status', { status: 'maybe', snapshot }],
  ['a missing status', { snapshot }],
  ['a missing snapshot', { status: 'ready' }],
  ['an invalid previous snapshot', { status: 'loading', snapshot: {} }],
  ['an invalid snapshot', { status: 'ready', snapshot: { ...snapshot, collectedAt: 'yesterday' } }],
])('rejects %s', (_, data) => {
  expect(pullRequestSnapshotStateSchema.safeParse(data).success).toBe(false);
});
