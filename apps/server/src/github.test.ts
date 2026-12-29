import { fetchSnapshot } from '@orghanize/github';
import { beforeEach, expect, test, vi } from 'vitest';
import { configureGithub } from './github.ts';

vi.mock(import('@orghanize/github'));

const snapshot = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };
const log = vi.spyOn(console, 'error');
beforeEach(() => {
  log.mockReset().mockReturnValue();
});

test('loads the pull requests of the configured user', async () => {
  vi.mocked(fetchSnapshot).mockResolvedValue(snapshot);
  const load = configureGithub({
    GITHUB_USER: ' octocat ',
    GITHUB_TOKEN: ' secret-token\n',
    GITHUB_API_URL: 'https://github.example/api/v3',
  });

  expect(await load?.()).toEqual(snapshot);
  expect(fetchSnapshot).toHaveBeenCalledExactlyOnceWith(
    'octocat',
    'secret-token',
    'https://github.example/api/v3',
  );
});

test.each([undefined, '', ' '])('does not load anything if the token is %j', (token) => {
  expect(configureGithub({ GITHUB_USER: 'octocat', GITHUB_TOKEN: token })).toBeUndefined();
  expect(log).not.toHaveBeenCalled();
});

test.each([undefined, ''])('says in the log that the user is missing if it is %j', (user) => {
  expect(configureGithub({ GITHUB_USER: user, GITHUB_TOKEN: 'secret-token' })).toBeUndefined();
  expect(log).toHaveBeenCalledExactlyOnceWith(
    'The pull requests are not loaded, as GITHUB_USER is missing.',
  );
});

test('removes the token from an error that repeats it', async () => {
  vi.mocked(fetchSnapshot).mockRejectedValue(new Error('Wrong: token secret-token'));
  const load = configureGithub({ GITHUB_USER: 'octocat', GITHUB_TOKEN: 'secret-token' });
  await expect(load?.()).rejects.toThrow(/^Wrong: token \*\*\*$/);
});
