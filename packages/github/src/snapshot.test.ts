import { afterEach, expect, test, vi } from 'vitest';
import { fetchOpenPullRequests } from './pull-requests.ts';
import { fetchSnapshot } from './snapshot.ts';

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

  expect(await fetchSnapshot('octocat', 'test-token', 'https://github.example/api/v3')).toEqual({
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

  await expect(fetchSnapshot('octocat', 'test-token')).rejects.toThrow('url');
});

test('removes the token from an error that repeats it', async () => {
  vi.mocked(fetchOpenPullRequests).mockRejectedValue(new Error('Wrong: token test-token'));

  await expect(fetchSnapshot('octocat', 'test-token')).rejects.toThrow(/^Wrong: token \*\*\*$/);
});
