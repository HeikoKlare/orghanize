import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fetchSnapshot } from '@orghanize/github';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { loadFromGithub, readSnapshot } from './snapshot.ts';

vi.mock(import('@orghanize/github'));

const collected = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };

let folder: string;
let file: string;
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'orghanize-'));
  file = path.join(folder, 'pull-requests.json');
  writeFileSync(file, JSON.stringify(collected));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

test('reads the collected data', () => {
  expect(readSnapshot(file)).toEqual(collected);
});

test('fails if the collected data is invalid', () => {
  writeFileSync(file, JSON.stringify({ ...collected, collectedAt: 'yesterday' }));
  expect(() => readSnapshot(file)).toThrow('collectedAt');
});

test('loads the pull requests of the user from GitHub', async () => {
  vi.mocked(fetchSnapshot).mockResolvedValue(collected);
  const apiUrl = 'https://github.example/api/v3';

  expect(await loadFromGithub('octocat', 'secret-token', apiUrl)).toEqual(collected);
  expect(fetchSnapshot).toHaveBeenCalledExactlyOnceWith('octocat', 'secret-token', apiUrl);
});

test('removes the token from an error of GitHub that repeats it', async () => {
  vi.mocked(fetchSnapshot).mockRejectedValue(new Error('Wrong: token secret-token'));
  await expect(loadFromGithub('octocat', 'secret-token')).rejects.toThrow(/^Wrong: token \*\*\*$/);
});
