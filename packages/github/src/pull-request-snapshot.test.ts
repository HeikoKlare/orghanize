import { inspect } from 'node:util';
import { afterEach, expect, test, vi } from 'vitest';
import { fetchOpenPullRequests } from './pull-requests.ts';
import { fetchPullRequestSnapshot } from './pull-request-snapshot.ts';

vi.mock(import('./pull-requests.ts'));

const pullRequest = {
  number: 7,
  title: 'Add a list',
  url: 'https://github.com/octo-org/tools/pull/7',
  repository: 'octo-org/tools',
  repositoryIsFork: false,
  createdAt: '2026-12-01T12:00:00Z',
  readySince: '2026-12-01T12:00:00Z',
  humanReview: null,
  copilotReview: null,
};

afterEach(() => {
  vi.useRealTimers();
});

test('contains the pull requests and when their collection started', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T12:00:00Z') });
  vi.mocked(fetchOpenPullRequests).mockImplementation(() => {
    vi.setSystemTime(new Date('2026-12-24T12:01:00Z'));
    return Promise.resolve([pullRequest]);
  });

  expect(
    await fetchPullRequestSnapshot('octocat', 'test-token', 'https://github.example/api/v3'),
  ).toEqual({
    collectedAt: '2026-12-24T12:00:00.000Z',
    pullRequests: [pullRequest],
  });
  expect(fetchOpenPullRequests).toHaveBeenCalledWith(
    'octocat',
    'test-token',
    'https://github.example/api/v3',
  );
});

test('fails if a pull request does not match the format', async () => {
  vi.mocked(fetchOpenPullRequests).mockResolvedValue([
    { ...pullRequest, url: 'javascript:alert(1)' },
  ]);

  await expect(fetchPullRequestSnapshot('octocat', 'test-token')).rejects.toThrow('url');
});

test('removes the token from an error that repeats it', async () => {
  const answer = { response: { data: 'token test-token' } };
  const error = Object.assign(new Error('Wrong: token test-token'), answer);
  vi.mocked(fetchOpenPullRequests).mockRejectedValue(error);

  const reason: unknown = await fetchPullRequestSnapshot('octocat', 'test-token').catch(
    (e: unknown) => e,
  );

  // Node prints errors that nobody catches like this, including all their properties.
  const printed = inspect(reason, { depth: null });
  expect(printed).toContain('Wrong: token ***');
  expect(printed).not.toContain('test-token');
});
