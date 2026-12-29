import type { Snapshot } from '@orghanize/core';
import { beforeEach, expect, test, vi } from 'vitest';
import { createLiveSnapshot } from './live-snapshot.ts';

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

test('is the collected one until the first refresh is done', async () => {
  const snapshot = createLiveSnapshot(collected, () => Promise.resolve(newer));
  const refresh = snapshot.refresh();
  expect(snapshot.current()).toEqual({ ...collected, canRefresh: true, isRefreshing: true });

  expect(await refresh).toBe(true);

  expect(snapshot.current()).toEqual({
    ...newer,
    environment: 'staging',
    canRefresh: true,
    isRefreshing: false,
  });
});

test('stays as it was if a refresh fails, and says why in the log', async () => {
  const load = vi.fn(() => Promise.resolve(newer));
  const snapshot = createLiveSnapshot(collected, load);
  await snapshot.refresh();
  load.mockRejectedValue(new Error('Bad credentials'));

  expect(await snapshot.refresh()).toBe(false);

  expect(snapshot.current()).toEqual({
    ...newer,
    environment: 'staging',
    canRefresh: true,
    isRefreshing: false,
  });
  expect(log).toHaveBeenCalledExactlyOnceWith('Loading the pull requests failed: Bad credentials');
});

test('logs only the message of an error, as other parts may contain the request', async () => {
  const error = Object.assign(new Error('Failed'), { request: 'secret-token' });
  await createLiveSnapshot(collected, () => Promise.reject(error)).refresh();
  expect(log.mock.calls.join()).not.toContain('secret-token');
});

test('asks GitHub only once if it is refreshed again in the meantime', async () => {
  const load = vi.fn(() => Promise.resolve(newer));
  const snapshot = createLiveSnapshot(collected, load);

  expect(await Promise.all([snapshot.refresh(), snapshot.refresh()])).toEqual([true, true]);
  expect(load).toHaveBeenCalledTimes(1);

  await snapshot.refresh();
  expect(load).toHaveBeenCalledTimes(2);
});

test('can be refreshed again after a failure', async () => {
  const load = vi.fn(() => Promise.reject<Snapshot>(new Error('Failed')));
  const snapshot = createLiveSnapshot(collected, load);
  await snapshot.refresh();
  load.mockResolvedValue(newer);

  expect(await snapshot.refresh()).toBe(true);
});

test('says that it cannot be refreshed without a way to load it', async () => {
  const snapshot = createLiveSnapshot(collected);
  expect(snapshot.current()).toEqual({ ...collected, canRefresh: false, isRefreshing: false });
  expect(await snapshot.refresh()).toBe(false);
  expect(log).not.toHaveBeenCalled();
});
