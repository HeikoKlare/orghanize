import type { Snapshot } from '@orghanize/core';
import { beforeEach, expect, test, vi } from 'vitest';
import { createLiveData } from './live-data.ts';

const first: Snapshot = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };
const second: Snapshot = { collectedAt: '2026-12-25T12:00:00Z', pullRequests: [] };

const log = vi.spyOn(console, 'error');
const load = vi.fn<() => Promise<Snapshot>>();
beforeEach(() => {
  vi.spyOn(console, 'log').mockReturnValue();
  log.mockReset().mockReturnValue();
  load.mockReset().mockResolvedValue(first);
});

test('is loading until the first list is there', async () => {
  const live = createLiveData('staging', load);
  const refresh = live.refresh();
  expect(live.current()).toEqual({ environment: 'staging', status: 'loading' });
  await refresh;
  expect(live.current()).toEqual({ environment: 'staging', status: 'ready', snapshot: first });
});

test('keeps the list while it is refreshed', async () => {
  const live = createLiveData('staging', load);
  await live.refresh();
  load.mockResolvedValue(second);
  const refresh = live.refresh();
  expect(live.current()).toEqual({ environment: 'staging', status: 'loading', snapshot: first });
  await refresh;
  expect(live.current()).toEqual({ environment: 'staging', status: 'ready', snapshot: second });
});

test('keeps the list if refreshing fails, until it works again', async () => {
  const live = createLiveData('staging', load);
  await live.refresh();
  load.mockRejectedValueOnce(new Error('Bad credentials'));
  await live.refresh();
  expect(live.current()).toEqual({ environment: 'staging', status: 'failed', snapshot: first });
  expect(log).toHaveBeenCalledExactlyOnceWith('Loading the pull requests failed: Bad credentials');

  await live.refresh();
  expect(live.current()).toEqual({ environment: 'staging', status: 'ready', snapshot: first });
});

test('says that loading failed if there is no list yet', async () => {
  load.mockRejectedValue(new Error('Bad credentials'));
  const live = createLiveData('staging', load);
  await live.refresh();
  expect(live.current()).toEqual({ environment: 'staging', status: 'failed' });
});

test('loads only once at the same time', async () => {
  const live = createLiveData('staging', load);
  await Promise.all([live.refresh(), live.refresh()]);
  expect(load).toHaveBeenCalledTimes(1);
});

test('logs only the message of an error, as other parts may contain the request', async () => {
  load.mockRejectedValue(Object.assign(new Error('Failed'), { request: 'secret-token' }));
  await createLiveData('staging', load).refresh();
  expect(log.mock.calls.join()).not.toContain('secret-token');
});
