import type { PullRequest } from '@orghanize/core';
import { act, cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// What the tests of the page share. Importing this file also resets the page after each test.

export const hour = 60 * 60 * 1000;

/** Noon of a day such as `2026-03-05` where the test runs, as the page shows local dates. */
export const noon = (day: string) => new Date(`${day}T12:00`).toISOString();

export function pullRequest(
  number: number,
  hoursOpen: number,
  hoursReady: number | null = hoursOpen,
) {
  const ago = (hours: number) => new Date(Date.now() - hours * hour).toISOString();
  return {
    number,
    title: `Change ${String(number)}`,
    url: `https://github.com/octo-org/tools/pull/${String(number)}`,
    repository: 'octo-org/tools',
    repositoryIsFork: false,
    createdAt: ago(hoursOpen),
    readySince: hoursReady === null ? null : ago(hoursReady),
    humanReview: null,
    copilotReview: null,
  };
}

let space = 0;
const observers = new Set<ResizeObserverCallback>();

/** Sets how many pixels wide the content is, as nothing has a size here. */
export function setSpace(width: number) {
  space = width;
  act(() => {
    for (const notify of observers) notify([], {} as ResizeObserver);
  });
}

class FakeResizeObserver implements ResizeObserver {
  private readonly notify: ResizeObserverCallback;
  constructor(notify: ResizeObserverCallback) {
    this.notify = notify;
  }
  observe() {
    observers.add(this.notify);
  }
  unobserve() {
    this.disconnect();
  }
  disconnect() {
    observers.delete(this.notify);
  }
}

export const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => space);
  space = 0;
});
afterEach(() => {
  // Before the cleanup, as nothing listens to it afterwards.
  window.dispatchEvent(new Event('online'));
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  fetchMock.mockReset();
});

/** Answers with the environment, and with the response for every request for the pull requests. */
export function respondWith(respond: () => Response, environment = 'preview') {
  fetchMock.mockImplementation((url) =>
    Promise.resolve(url === './installation.json' ? Response.json({ environment }) : respond()),
  );
}

export function serve(pullRequests: PullRequest[], hoursSinceCollection = 0) {
  const collectedAt = new Date(Date.now() - hoursSinceCollection * hour).toISOString();
  respondWith(() => Response.json({ status: 'ready', snapshot: { collectedAt, pullRequests } }));
}

/** The table of pull requests, once it is shown. */
export const findPullRequests = async () =>
  within(await screen.findByRole('table', { name: 'Pull requests' }));

/** The rows of the pull request table without the header. */
export const findRows = async () => (await findPullRequests()).getAllByRole('row').slice(1);

/** The numbers of the shown pull requests, from top to bottom. */
export const shownNumbers = async () =>
  (await findRows()).map((row) =>
    Number(/#(\d+)$/.exec(within(row).getByRole('link').textContent)?.[1]),
  );
