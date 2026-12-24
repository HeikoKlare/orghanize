import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fetchOpenPullRequests } from '@orghanize/github';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { collect } from './collect.ts';

vi.mock(import('@orghanize/github'));

const pullRequest = {
  number: 7,
  title: 'Add a list',
  url: 'https://github.com/octo-org/tools/pull/7',
  repository: 'octo-org/tools',
  createdAt: '2026-12-01T12:00:00Z',
};

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'collect-'));
});
afterEach(async () => {
  await rm(folder, { recursive: true });
});

test('writes the pull requests of the user into a new folder', async () => {
  vi.mocked(fetchOpenPullRequests).mockResolvedValue([pullRequest]);
  const file = path.join(folder, 'public', 'snapshot.json');

  await collect('octocat', 'test-token', file);

  expect(fetchOpenPullRequests).toHaveBeenCalledWith('octocat', 'test-token');
  expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({ pullRequests: [pullRequest] });
});

test('keeps the previous file if the new data is invalid', async () => {
  vi.mocked(fetchOpenPullRequests).mockResolvedValue([{ ...pullRequest, url: 'javascript:' }]);
  const file = path.join(folder, 'snapshot.json');
  await writeFile(file, 'previous');

  await expect(collect('octocat', 'test-token', file)).rejects.toThrow();

  expect(await readFile(file, 'utf8')).toBe('previous');
});
