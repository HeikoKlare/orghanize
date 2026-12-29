import { fetchSnapshot } from '@orghanize/github';
import { expect, test, vi } from 'vitest';
import { configureGithub } from './github.ts';

vi.mock(import('@orghanize/github'));

test('loads the pull requests of the user', async () => {
  const snapshot = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };
  vi.mocked(fetchSnapshot).mockResolvedValue(snapshot);
  const load = configureGithub('octocat', 'secret-token', 'https://github.example/api/v3');

  expect(await load()).toEqual(snapshot);
  expect(fetchSnapshot).toHaveBeenCalledExactlyOnceWith(
    'octocat',
    'secret-token',
    'https://github.example/api/v3',
  );
});

test('removes the token from an error that repeats it', async () => {
  vi.mocked(fetchSnapshot).mockRejectedValue(new Error('Wrong: token secret-token'));
  const load = configureGithub('octocat', 'secret-token');
  await expect(load()).rejects.toThrow(/^Wrong: token \*\*\*$/);
});
