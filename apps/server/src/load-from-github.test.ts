import { fetchSnapshot } from '@orghanize/github';
import { expect, test, vi } from 'vitest';
import { loadFromGithub } from './load-from-github.ts';

vi.mock(import('@orghanize/github'));

test('loads the pull requests of the user from GitHub', async () => {
  const collected = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };
  vi.mocked(fetchSnapshot).mockResolvedValue(collected);
  const apiUrl = 'https://github.example/api/v3';

  expect(await loadFromGithub('octocat', 'secret-token', apiUrl)).toEqual(collected);
  expect(fetchSnapshot).toHaveBeenCalledExactlyOnceWith('octocat', 'secret-token', apiUrl);
});

test('removes the token from an error of GitHub that repeats it', async () => {
  vi.mocked(fetchSnapshot).mockRejectedValue(new Error('Wrong: token secret-token'));
  await expect(loadFromGithub('octocat', 'secret-token')).rejects.toThrow(/^Wrong: token \*\*\*$/);
});
