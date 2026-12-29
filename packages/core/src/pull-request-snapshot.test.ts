import { expect, test } from 'vitest';
import { pullRequestSnapshotSchema } from './pull-request-snapshot.ts';

const pullRequest = {
  number: 7,
  title: 'Add a list',
  url: 'https://github.com/octo-org/tools/pull/7',
  repository: 'octo-org/tools',
  repositoryIsFork: true,
  createdAt: '2026-12-01T12:00:00Z',
  readySince: '2026-12-03T12:00:00Z',
  humanReview: {
    state: 'approved',
    reviewers: [{ name: 'ann', state: 'approved' }],
    outdated: false,
  },
  copilotReview: { state: 'changes-recommended', outdated: true },
};

const collectedAt = '2026-12-24T12:00:00Z';

test('accepts a list of pull requests', () => {
  const snapshot = { collectedAt, pullRequests: [pullRequest] };
  expect(pullRequestSnapshotSchema.parse(snapshot)).toEqual(snapshot);
});

test('accepts a draft, which is not ready', () => {
  const snapshot = { collectedAt, pullRequests: [{ ...pullRequest, readySince: null }] };
  expect(pullRequestSnapshotSchema.parse(snapshot)).toEqual(snapshot);
});

test('accepts a pull request without a review', () => {
  const snapshot = {
    collectedAt,
    pullRequests: [{ ...pullRequest, humanReview: null, copilotReview: null }],
  };
  expect(pullRequestSnapshotSchema.parse(snapshot)).toEqual(snapshot);
});

test('accepts an empty list', () => {
  const snapshot = { collectedAt, pullRequests: [] };
  expect(pullRequestSnapshotSchema.parse(snapshot)).toEqual(snapshot);
});

test('removes fields that are not part of the format', () => {
  const snapshot = {
    collectedAt,
    pullRequests: [{ ...pullRequest, secret: 'x' }],
    secret: 'x',
  };
  expect(pullRequestSnapshotSchema.parse(snapshot)).toEqual({
    collectedAt,
    pullRequests: [pullRequest],
  });
});

test.each([
  ['a script as link', { url: 'javascript:alert(1)' }],
  ['an unencrypted link', { url: 'http://github.com/octo-org/tools/pull/7' }],
  ['a repository without owner', { repository: 'tools' }],
  ['a repository that may be a fork', { repositoryIsFork: undefined }],
  ['a date that is none', { createdAt: 'yesterday' }],
  ['a date of readiness that is none', { readySince: 'yesterday' }],
  ['a missing date of readiness', { readySince: undefined }],
  ['a missing review', { humanReview: undefined }],
  ['an unknown review state', { humanReview: { ...pullRequest.humanReview, state: 'maybe' } }],
  ['a review without reviewers', { humanReview: { ...pullRequest.humanReview, reviewers: [] } }],
  [
    'a reviewer without a name',
    { humanReview: { ...pullRequest.humanReview, reviewers: [{ name: '', state: 'approved' }] } },
  ],
  [
    'an unknown state of a reviewer',
    { humanReview: { ...pullRequest.humanReview, reviewers: [{ name: 'ann', state: 'maybe' }] } },
  ],
  ['a missing Copilot review', { copilotReview: undefined }],
  ['an unknown Copilot state', { copilotReview: { state: 'maybe', outdated: false } }],
  ['a number that is not positive', { number: 0 }],
  ['a missing title', { title: undefined }],
])('rejects %s', (_, change) => {
  const snapshot = { collectedAt, pullRequests: [{ ...pullRequest, ...change }] };
  expect(pullRequestSnapshotSchema.safeParse(snapshot).success).toBe(false);
});

test('rejects data without a list', () => {
  expect(pullRequestSnapshotSchema.safeParse({ collectedAt }).success).toBe(false);
});

test.each([undefined, 'yesterday'])('rejects %s as the time of collection', (time) => {
  expect(pullRequestSnapshotSchema.safeParse({ collectedAt: time, pullRequests: [] }).success).toBe(
    false,
  );
});
