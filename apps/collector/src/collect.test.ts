import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fetchSnapshot } from '@orghanize/github';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { collect } from './collect.ts';

vi.mock(import('@orghanize/github'));

const snapshot = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'collect-'));
});
afterEach(async () => {
  await rm(folder, { recursive: true });
});

test('writes the collected data into a new folder', async () => {
  vi.mocked(fetchSnapshot).mockResolvedValue(snapshot);
  const file = path.join(folder, 'public', 'snapshot.json');

  await collect('octocat', 'test-token', file);

  expect(fetchSnapshot).toHaveBeenCalledWith('octocat', 'test-token');
  expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({
    environment: 'preview',
    status: 'ready',
    snapshot,
  });
});

test('keeps the previous file if collecting fails', async () => {
  vi.mocked(fetchSnapshot).mockRejectedValue(new Error('Invalid'));
  const file = path.join(folder, 'snapshot.json');
  await writeFile(file, 'previous');

  await expect(collect('octocat', 'test-token', file)).rejects.toThrow('Invalid');

  expect(await readFile(file, 'utf8')).toBe('previous');
});
