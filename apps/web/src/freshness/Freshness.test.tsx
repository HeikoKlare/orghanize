// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { App } from '../App.tsx';
import {
  fetchMock,
  findRows,
  hour,
  pullRequest,
  serve,
  shownNumbers,
} from '../shared/test-page.ts';

/** The only place that knows the wording, so that a new one cannot hide a wrong warning. */
const queryOldDataWarning = () => screen.queryByText(/24 hours old/);

const queryRefresh = () => screen.queryByRole('button', { name: /^Refresh/ });
const queryFailure = () => screen.queryByText('Refreshing failed');

/** A server whose list is from March 5. `refresh` answers when the user asks for a newer one. */
function onServer({
  canRefresh = true,
  refresh = () => Promise.resolve(new Response('', { status: 404 })),
}: {
  canRefresh?: boolean;
  refresh?: () => Promise<Response>;
}) {
  const refreshes = vi.fn(refresh);
  fetchMock.mockImplementation((url, options) => {
    if (url === './refresh' && options?.method === 'POST') return refreshes();
    return Promise.resolve(serverData('2026-03-05T12:00:00Z', 7, canRefresh));
  });
  return refreshes;
}

const serverData = (collectedAt: string, number: number, canRefresh = true, isRefreshing = false) =>
  Response.json({
    collectedAt,
    environment: 'staging',
    canRefresh,
    isRefreshing,
    pullRequests: [pullRequest(number, 49)],
  });

const clickRefresh = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /^Refresh/ }));
};

test.each([
  ['a list', [pullRequest(7, 49)]],
  ['an empty list', []],
])('shows when %s was collected and links to where it can be refreshed', async (_, list) => {
  fetchMock.mockImplementation(() =>
    Promise.resolve(Response.json({ collectedAt: '2026-03-05T12:00:00Z', pullRequests: list })),
  );
  render(<App />);

  expect(await screen.findByText(/^Collected Mar 5, 2026, \d/)).toBeTruthy();
  expect(queryRefresh()).toBeNull();
  const link = screen.getByRole('link', { name: 'Refresh on GitHub' });
  // Any repository, so that the test still holds if this one is moved.
  expect(link.getAttribute('href')).toMatch(
    /^https:\/\/github\.com\/[^/]+\/[^/]+\/actions\/workflows\/site\.yml$/,
  );
});

test('has neither a link nor a button on a server without a token', async () => {
  onServer({ canRefresh: false });
  render(<App />);

  expect(await screen.findByText(/^Collected Mar 5, 2026, \d/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Refresh on GitHub' })).toBeNull();
  expect(queryRefresh()).toBeNull();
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

test('refreshing on a server changes the list and its time', async () => {
  onServer({ refresh: () => Promise.resolve(serverData('2026-03-06T12:00:00Z', 8)) });
  render(<App />);
  expect(await shownNumbers()).toEqual([7]);
  expect(screen.queryByRole('link', { name: 'Refresh on GitHub' })).toBeNull();

  await clickRefresh();

  expect(await screen.findByText(/^Collected Mar 6, 2026, \d/)).toBeTruthy();
  expect(await shownNumbers()).toEqual([8]);
  expect(queryFailure()).toBeNull();
});

test('shows that it is refreshing, and does not start again meanwhile', async () => {
  let finish: (response: Response) => void = () => undefined;
  const refreshes = onServer({ refresh: () => new Promise((resolve) => (finish = resolve)) });
  render(<App />);

  await clickRefresh();
  await waitFor(() => {
    expect(queryRefresh()?.getAttribute('aria-disabled')).toBe('true');
  });
  expect(screen.getAllByText('Refreshing…').length).toBeGreaterThan(0);
  await clickRefresh();
  expect(refreshes).toHaveBeenCalledTimes(1);

  finish(serverData('2026-03-06T12:00:00Z', 8));
  await waitFor(() => {
    expect(queryRefresh()?.getAttribute('aria-disabled')).not.toBe('true');
  });
  expect(screen.queryByText('Refreshing…')).toBeNull();
});

test.each([
  ['GitHub cannot be reached', () => Promise.resolve(new Response('', { status: 502 }))],
  ['the server cannot be reached', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['the answer is invalid', () => Promise.resolve(Response.json({ pullRequests: [] }))],
])('keeps the list and says so if %s, until it works again', async (_, refresh) => {
  const refreshes = onServer({ refresh });
  render(<App />);

  await clickRefresh();
  await waitFor(() => {
    expect(queryFailure()).toBeTruthy();
  });
  expect(screen.getByRole('alert').textContent).toContain('Refreshing failed');
  expect(await shownNumbers()).toEqual([7]);
  expect(screen.getByText(/^Collected Mar 5, 2026, \d/)).toBeTruthy();

  refreshes.mockResolvedValue(serverData('2026-03-06T12:00:00Z', 8));
  await clickRefresh();
  await waitFor(() => {
    expect(queryFailure()).toBeNull();
  });
  expect(await shownNumbers()).toEqual([8]);
});

test('says at once that refreshing failed if the device is offline', async () => {
  onServer({ refresh: () => Promise.reject(new TypeError('Failed to fetch')) });
  render(<App />);
  await findRows();
  window.dispatchEvent(new Event('offline'));

  await clickRefresh();

  await waitFor(() => {
    expect(queryFailure()).toBeTruthy();
  });
});

test('no longer says that refreshing failed once a newer list arrives in another way', async () => {
  onServer({ refresh: () => Promise.reject(new TypeError('Failed to fetch')) });
  render(<App />);
  await clickRefresh();
  await waitFor(() => {
    expect(queryFailure()).toBeTruthy();
  });

  // The connection was lost, but the server has finished. The user returns to the page.
  fetchMock.mockImplementation(() => Promise.resolve(serverData('2026-03-06T12:00:00Z', 8)));
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));

  expect(await screen.findByText(/^Collected Mar 6, 2026, \d/)).toBeTruthy();
  expect(queryFailure()).toBeNull();
});

test('an older answer that arrives late does not replace the refreshed list', async () => {
  onServer({ refresh: () => Promise.resolve(serverData('2026-03-06T12:00:00Z', 8)) });
  render(<App />);
  await findRows();
  let answerLate: (response: Response) => void = () => undefined;
  fetchMock.mockImplementationOnce(() => new Promise((resolve) => (answerLate = resolve)));
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  await waitFor(() => {
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  await clickRefresh();
  await screen.findByText(/^Collected Mar 6, 2026, \d/);
  await act(async () => {
    answerLate(serverData('2026-03-05T12:00:00Z', 7));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

  expect(await shownNumbers()).toEqual([8]);
});

test('tells screen readers when refreshing starts and what came of it', async () => {
  let finish: (response: Response) => void = () => undefined;
  onServer({ refresh: () => new Promise((resolve) => (finish = resolve)) });
  render(<App />);
  await findRows();
  // Already there before, as many screen readers only announce changes of an existing element.
  const status = screen.getByText(/^Collected Mar 5/);
  expect(status.getAttribute('role')).toBe('status');
  expect(status.textContent).not.toContain('Refreshing…');

  await clickRefresh();
  await waitFor(() => {
    expect(status.textContent).toContain('Refreshing…');
  });
  finish(serverData('2026-03-06T12:00:00Z', 8));
  await waitFor(() => {
    expect(status.textContent).toMatch(/^Collected Mar 6, 2026, [^…]*$/);
  });
});

test('gets the new list if the answer to a refresh is lost, but the server has finished', async () => {
  const refreshes = onServer({});
  refreshes.mockImplementation(() => {
    fetchMock.mockImplementation(() => Promise.resolve(serverData('2026-03-06T12:00:00Z', 8)));
    return Promise.reject(new TypeError('Failed to fetch'));
  });
  render(<App />);

  await clickRefresh();

  expect(await screen.findByText(/^Collected Mar 6, 2026, \d/)).toBeTruthy();
  expect(queryFailure()).toBeNull();
});

test('does not say that refreshing failed while the server is still loading', async () => {
  const refreshes = onServer({});
  refreshes.mockImplementation(() => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(serverData('2026-03-05T12:00:00Z', 7, true, true)),
    );
    return Promise.reject(new TypeError('Failed to fetch'));
  });
  render(<App />);
  await clickRefresh();

  await waitFor(() => {
    expect(fetchMock).toHaveBeenCalledTimes(3); // the page, the refresh, and asking again
  });
  await waitFor(() => {
    expect(queryFailure()).toBeNull();
    expect(queryRefresh()?.getAttribute('aria-disabled')).toBe('true');
  });
});

test('shows that the server is still loading after its start, then shows the new list', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  fetchMock.mockImplementation(() =>
    Promise.resolve(serverData('2026-03-05T12:00:00Z', 7, true, true)),
  );
  render(<App />);
  expect(await shownNumbers()).toEqual([7]);
  expect(queryRefresh()?.getAttribute('aria-disabled')).toBe('true');
  expect(screen.getAllByText('Refreshing…').length).toBeGreaterThan(0);

  fetchMock.mockImplementation(() => Promise.resolve(serverData('2026-03-06T12:00:00Z', 8)));
  await act(() => vi.advanceTimersByTimeAsync(2000));

  expect(await screen.findByText(/^Collected Mar 6, 2026, \d/)).toBeTruthy();
  expect(await shownNumbers()).toEqual([8]);
  expect(queryRefresh()?.getAttribute('aria-disabled')).not.toBe('true');

  // The page does not keep asking.
  fetchMock.mockClear();
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(fetchMock).not.toHaveBeenCalled();
});

test('does not look busy while the server cannot be reached, and recovers', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  fetchMock.mockImplementation(() =>
    Promise.resolve(serverData('2026-03-05T12:00:00Z', 7, true, true)),
  );
  render(<App />);
  await findRows();

  fetchMock.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));
  await act(() => vi.advanceTimersByTimeAsync(2000));
  await waitFor(() => {
    expect(queryRefresh()?.getAttribute('aria-disabled')).not.toBe('true');
  });

  fetchMock.mockImplementation(() => Promise.resolve(serverData('2026-03-06T12:00:00Z', 8)));
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(await shownNumbers()).toEqual([8]);
});
