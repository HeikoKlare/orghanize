import type { PullRequestSnapshot } from '@orghanize/core';
import { beforeEach, expect, test, vi } from 'vitest';
import { createLivePullRequests } from './live-pull-requests.ts';

const first: PullRequestSnapshot = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };
const second: PullRequestSnapshot = { collectedAt: '2026-12-25T12:00:00Z', pullRequests: [] };

const log = vi.spyOn(console, 'error');
const load = vi.fn<() => Promise<PullRequestSnapshot>>();
beforeEach(() => {
  vi.spyOn(console, 'log').mockReturnValue();
  log.mockReset().mockReturnValue();
  load.mockReset().mockResolvedValue(first);
});

test('is loading until the first list is there', async () => {
  const live = createLivePullRequests(load);
  const refresh = live.refresh();
  expect(live.current()).toEqual({ status: 'loading' });
  await refresh;
  expect(live.current()).toEqual({ status: 'ready', snapshot: first });
});

test('keeps the list while it is refreshed', async () => {
  const live = createLivePullRequests(load);
  await live.refresh();
  load.mockResolvedValue(second);
  const refresh = live.refresh();
  expect(live.current()).toEqual({ status: 'loading', snapshot: first });
  await refresh;
  expect(live.current()).toEqual({ status: 'ready', snapshot: second });
});

test('keeps the list if refreshing fails, until it works again', async () => {
  const live = createLivePullRequests(load);
  await live.refresh();
  load.mockRejectedValueOnce(new Error('Bad credentials'));
  await live.refresh();
  expect(live.current()).toEqual({ status: 'failed', snapshot: first });
  expect(log).toHaveBeenCalledExactlyOnceWith('Loading the pull requests failed: Bad credentials');

  await live.refresh();
  expect(live.current()).toEqual({ status: 'ready', snapshot: first });
});

test('says that loading failed if there is no list yet', async () => {
  load.mockRejectedValue(new Error('Bad credentials'));
  const live = createLivePullRequests(load);
  await live.refresh();
  expect(live.current()).toEqual({ status: 'failed' });
});

test('loads only once at the same time', async () => {
  const live = createLivePullRequests(load);
  await Promise.all([live.refresh(), live.refresh()]);
  expect(load).toHaveBeenCalledTimes(1);
});
