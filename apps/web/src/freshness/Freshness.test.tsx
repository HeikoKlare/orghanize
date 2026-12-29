// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { App } from '../App.tsx';
import { fetchMock, findRows, hour, pullRequest, serve } from '../shared/test-page.ts';

/** The only place that knows the wording, so that a new one cannot hide a wrong warning. */
const queryOldDataWarning = () => screen.queryByText(/24 hours old/);

test.each([
  ['a list', [pullRequest(7, 49)]],
  ['an empty list', []],
])('shows when %s was collected and links to where it can be refreshed', async (_, list) => {
  fetchMock.mockImplementation(() =>
    Promise.resolve(
      Response.json({
        environment: 'preview',
        status: 'ready',
        snapshot: { collectedAt: '2026-03-05T12:00:00Z', pullRequests: list },
      }),
    ),
  );
  render(<App />);

  expect(await screen.findByText(/^Collected Mar 5, 2026, \d/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Refresh/ })).toBeNull();
  const link = screen.getByRole('link', { name: 'Refresh on GitHub' });
  // Any repository, so that the test still holds if this one is moved.
  expect(link.getAttribute('href')).toMatch(
    /^https:\/\/github\.com\/[^/]+\/[^/]+\/actions\/workflows\/site\.yml$/,
  );
});

test('has no link to refresh the list on a server, as the workflow does not reach it', async () => {
  fetchMock.mockImplementation(() =>
    Promise.resolve(
      Response.json({
        environment: 'staging',
        status: 'ready',
        snapshot: { collectedAt: '2026-03-05T12:00:00Z', pullRequests: [] },
      }),
    ),
  );
  render(<App />);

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
