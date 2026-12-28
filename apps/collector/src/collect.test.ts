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
  repositoryIsFork: false,
  createdAt: '2026-12-01T12:00:00Z',
  readySince: '2026-12-01T12:00:00Z',
  humanReview: null,
  copilotReview: null,
};

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'collect-'));
});
afterEach(async () => {
  vi.useRealTimers();
  await rm(folder, { recursive: true });
});

test('writes the pull requests and when their collection started into a new folder', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T12:00:00Z') });
  vi.mocked(fetchOpenPullRequests).mockImplementation(() => {
    vi.setSystemTime(new Date('2026-12-24T12:01:00Z'));
    return Promise.resolve([pullRequest]);
  });
  const file = path.join(folder, 'public', 'snapshot.json');

  await collect('octocat', 'test-token', file);

  expect(fetchOpenPullRequests).toHaveBeenCalledWith('octocat', 'test-token');
  expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({
    collectedAt: '2026-12-24T12:00:00.000Z',
    pullRequests: [pullRequest],
  });
});

test('keeps the previous file if the new data is invalid', async () => {
  vi.mocked(fetchOpenPullRequests).mockResolvedValue([{ ...pullRequest, url: 'javascript:' }]);
  const file = path.join(folder, 'snapshot.json');
  await writeFile(file, 'previous');

  await expect(collect('octocat', 'test-token', file)).rejects.toThrow();

  expect(await readFile(file, 'utf8')).toBe('previous');
});
