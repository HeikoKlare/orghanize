import type { PullRequest } from '@orghanize/core';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// What the tests of the page share. Importing this file also resets the page after each test.

export const hour = 60 * 60 * 1000;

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

export const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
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

export function serve(pullRequests: PullRequest[], hoursSinceCollection = 0) {
  const collectedAt = new Date(Date.now() - hoursSinceCollection * hour).toISOString();
  fetchMock.mockImplementation(() => Promise.resolve(Response.json({ collectedAt, pullRequests })));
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
