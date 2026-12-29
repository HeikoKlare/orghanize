import { expect, test } from 'vitest';
import { pageDataSchema, snapshotSchema } from './page-data.ts';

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
  expect(snapshotSchema.parse(snapshot)).toEqual(snapshot);
});

test('accepts a draft, which is not ready', () => {
  const snapshot = { collectedAt, pullRequests: [{ ...pullRequest, readySince: null }] };
  expect(snapshotSchema.parse(snapshot)).toEqual(snapshot);
});

test('accepts a pull request without a review', () => {
  const snapshot = {
    collectedAt,
    pullRequests: [{ ...pullRequest, humanReview: null, copilotReview: null }],
  };
  expect(snapshotSchema.parse(snapshot)).toEqual(snapshot);
});

test('accepts an empty list', () => {
  const snapshot = { collectedAt, pullRequests: [] };
  expect(snapshotSchema.parse(snapshot)).toEqual(snapshot);
});

test.each(['staging', 'production'])('accepts a server that says it is %s', (environment) => {
  const snapshot = { collectedAt, environment, pullRequests: [] };
  expect(snapshotSchema.parse(snapshot)).toEqual(snapshot);
});

test.each(['Production', 'preview', '', null])('rejects %j as the environment', (environment) => {
  const snapshot = { collectedAt, environment, pullRequests: [] };
  expect(snapshotSchema.safeParse(snapshot).success).toBe(false);
});

test('removes fields that are not part of the format', () => {
  const snapshot = {
    collectedAt,
    pullRequests: [{ ...pullRequest, secret: 'x' }],
    secret: 'x',
  };
  expect(snapshotSchema.parse(snapshot)).toEqual({ collectedAt, pullRequests: [pullRequest] });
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
  expect(snapshotSchema.safeParse(snapshot).success).toBe(false);
});

test('rejects data without a list', () => {
  expect(snapshotSchema.safeParse({ collectedAt }).success).toBe(false);
});

test.each([undefined, 'yesterday'])('rejects %s as the time of collection', (time) => {
  expect(snapshotSchema.safeParse({ collectedAt: time, pullRequests: [] }).success).toBe(false);
});

test.each(['loading', 'failed', 'not-configured'])(
  'the page can also get the state "%s" from a server without a list',
  (status) => {
    const data = { environment: 'staging', status };
    expect(pageDataSchema.parse(data)).toEqual(data);
  },
);

test.each([undefined, 'loading', 'failed'])('the page can get a list with state %s', (status) => {
  const snapshot = { collectedAt, environment: 'staging', status, pullRequests: [pullRequest] };
  expect(pageDataSchema.parse(snapshot)).toEqual(snapshot);
});

test.each([
  ['an unknown state', { environment: 'staging', status: 'maybe' }],
  ['a state without a server', { status: 'loading' }],
  ['neither a list nor a state', { environment: 'staging' }],
  [
    'an invalid list next to a state',
    { environment: 'staging', status: 'loading', collectedAt, pullRequests: [{}] },
  ],
])('rejects %s', (_, data) => {
  expect(pageDataSchema.safeParse(data).success).toBe(false);
});
