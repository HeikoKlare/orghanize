import type { Snapshot } from '@orghanize/core';
import { beforeEach, expect, test, vi } from 'vitest';
import { createList } from './list.ts';

const collected: Snapshot = {
  collectedAt: '2026-12-24T12:00:00Z',
  environment: 'staging',
  pullRequests: [],
};
const newer: Snapshot = { collectedAt: '2026-12-25T12:00:00Z', pullRequests: [] };

const log = vi.spyOn(console, 'error');
beforeEach(() => {
  vi.spyOn(console, 'log').mockReturnValue();
  log.mockReset().mockReturnValue();
});

test('is the collected list until the first refresh is done', async () => {
  const list = createList(collected, () => Promise.resolve(newer));
  const refresh = list.refresh();
  expect(list.current()).toEqual(collected);

  await refresh;

  expect(list.current()).toEqual({ ...newer, environment: 'staging' });
});

test('stays as it was if a refresh fails, and says why in the log', async () => {
  const load = vi.fn(() => Promise.resolve(newer));
  const list = createList(collected, load);
  await list.refresh();
  load.mockRejectedValue(new Error('Bad credentials'));

  await list.refresh();

  expect(list.current()).toEqual({ ...newer, environment: 'staging' });
  expect(log).toHaveBeenCalledExactlyOnceWith('Loading the pull requests failed: Bad credentials');
});

test('logs only the message of an error, as other parts may contain the request', async () => {
  const error = Object.assign(new Error('Failed'), { request: 'secret-token' });
  await createList(collected, () => Promise.reject(error)).refresh();
  expect(log.mock.calls.join()).not.toContain('secret-token');
});
