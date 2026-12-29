// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { App } from '../App.tsx';
import {
  fetchMock,
  findRows,
  hour,
  pullRequest,
  respondWith,
  serve,
  shownNumbers,
} from '../shared/test-page.ts';

/** The only place that knows the wording, so that a new one cannot hide a wrong warning. */
const queryOldDataWarning = () => screen.queryByText(/24 hours old/);

test.each([
  ['a list', [pullRequest(7, 49)]],
  ['an empty list', []],
])('shows when %s was collected and links to where it can be refreshed', async (_, list) => {
  respondWith(() =>
    Response.json({
      status: 'ready',
      snapshot: { collectedAt: '2026-03-05T12:00:00Z', pullRequests: list },
    }),
  );
  render(<App />);

  expect(await screen.findByText(/^Collected Mar 5, 2026, \d/)).toBeTruthy();
  const link = await screen.findByRole('link', { name: 'Refresh on GitHub' });
  // Any repository, so that the test still holds if this one is moved.
  expect(link.getAttribute('href')).toMatch(
    /^https:\/\/github\.com\/[^/]+\/[^/]+\/actions\/workflows\/site\.yml$/,
  );
});

test('has no link to refresh the list on a server, as the workflow does not reach it', async () => {
  respondWith(
    () =>
      Response.json({
        status: 'ready',
        snapshot: { collectedAt: '2026-03-05T12:00:00Z', pullRequests: [] },
      }),
    'staging',
  );
  render(<App />);
  await screen.findByText(/^Staging/);

  expect(await screen.findByText(/^Collected Mar 5, 2026, \d/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Refresh on GitHub' })).toBeNull();
});

test.each([
  ['a list', [pullRequest(7, 49)]],
  ['an empty list', []],
])('warns if %s is more than 24 hours old', async (_, list) => {
  serve(list, 24.1);
  render(<App />);
  await waitFor(() => {
    expect(queryOldDataWarning()).toBeTruthy();
  });
});

test('does not warn if the data is less than 24 hours old', async () => {
  serve([pullRequest(7, 49)], 23.9);
  render(<App />);
  await findRows();
  expect(queryOldDataWarning()).toBeNull();
});

test.each([
  ['loading newer data fails', 'online'],
  ['the device is offline', 'offline'],
])('warns when the user returns to old data and %s', async (_, connection) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  serve([pullRequest(7, 49)], 23);
  render(<App />);
  await findRows();

  fetchMock.mockImplementation(() => Promise.resolve(new Response('', { status: 503 })));
  window.dispatchEvent(new Event(connection));
  vi.setSystemTime(Date.now() + 2 * hour);
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));

  await waitFor(() => {
    expect(queryOldDataWarning()).toBeTruthy();
  });
  expect(await findRows()).toHaveLength(1);
});

test('warns while the page stays visible', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  serve([pullRequest(7, 49)], 23);
  render(<App />);
  await findRows();
  expect(queryOldDataWarning()).toBeNull();

  act(() => {
    vi.advanceTimersByTime(2 * hour);
  });

  expect(queryOldDataWarning()).toBeTruthy();
});

/** Shows a list from a server, which then cannot be reached when the user returns to the page. */
async function loseConnection(environment: string) {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const answer = (collectedAt: string, number: number) => () =>
    Response.json({
      status: 'ready',
      snapshot: { collectedAt, pullRequests: [pullRequest(number, 49)] },
    });
  respondWith(answer('2026-03-05T12:00:00Z', 7), environment);
  render(<App />);
  expect(await shownNumbers()).toEqual([7]);

  respondWith(() => Response.error(), environment);
  fetchMock.mockClear();
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  await waitFor(() => {
    expect(fetchMock).toHaveBeenCalledWith('./pull-requests.json', expect.anything());
  });
  return () => {
    respondWith(answer('2026-03-06T12:00:00Z', 8), environment);
  };
}
const queryLost = () => screen.queryByText('The server cannot be reached');

test('says so if the server cannot be reached, and keeps the list and trying', async () => {
  const reconnect = await loseConnection('staging');
  await waitFor(() => {
    expect(queryLost()).toBeTruthy();
  });
  expect(await shownNumbers()).toEqual([7]);

  // Nobody returns to the page.
  reconnect();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(await shownNumbers()).toEqual([8]);
  expect(queryLost()).toBeNull();
});

test('a preview does not mention a server, as it has none', async () => {
  await loseConnection('preview');
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(await shownNumbers()).toEqual([7]);
  expect(queryLost()).toBeNull();
});
