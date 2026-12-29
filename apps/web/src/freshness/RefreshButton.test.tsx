// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { App } from '../App.tsx';
import { fetchMock, pullRequest, shownNumbers } from '../shared/test-page.ts';

const old = {
  status: 'ready',
  snapshot: { collectedAt: '2026-03-05T12:00:00Z', pullRequests: [pullRequest(7, 49)] },
};
const newer = {
  status: 'ready',
  snapshot: { collectedAt: '2026-03-06T12:00:00Z', pullRequests: [pullRequest(8, 49)] },
};

/** What the server answers at the moment, or nothing if it cannot be reached. */
let data: object | undefined;
/** What a click changes on the server. */
const onRefresh = vi.fn<() => void>();

beforeEach(() => {
  // The page asks again every second while the server is loading.
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  data = old;
  onRefresh.mockReset().mockImplementation(() => (data = { ...old, status: 'loading' }));
  fetchMock.mockImplementation((url, options) => {
    if (url === './installation.json') {
      return Promise.resolve(Response.json({ environment: 'staging' }));
    }
    if (url === './refresh' && options?.method === 'POST' && data) {
      onRefresh();
      return Promise.resolve(new Response(null, { status: 202 }));
    }
    return data
      ? Promise.resolve(Response.json(data))
      : Promise.reject(new TypeError('Failed to fetch'));
  });
});

const button = () => screen.findByRole('button', { name: /^Refresh/ });
const isBusy = async () => (await button()).getAttribute('aria-disabled') === 'true';
const click = async () => {
  fireEvent.click(await button());
};
const waitUntilBusy = (busy: boolean) =>
  waitFor(async () => {
    expect(await isBusy()).toBe(busy);
  });
const askAgain = () => act(() => vi.advanceTimersByTimeAsync(1000));
const failure = () => screen.queryByText('Refreshing failed');
const isLost = () => screen.queryByText('The server cannot be reached');

test('refreshing changes the list and its time, and shows that it is busy meanwhile', async () => {
  render(<App />);
  expect(await shownNumbers()).toEqual([7]);
  expect(await isBusy()).toBe(false);

  await click();
  await waitUntilBusy(true);
  await askAgain();
  await click();
  expect(await isBusy()).toBe(true);
  expect(onRefresh).toHaveBeenCalledTimes(1);
  expect(await shownNumbers()).toEqual([7]);

  data = newer;
  await askAgain();
  await waitUntilBusy(false);
  expect(await shownNumbers()).toEqual([8]);
  expect(screen.getByText(/^Collected Mar 6, 2026, \d/)).toBeTruthy();
  expect(failure()).toBeNull();
});

test('keeps the list and says so if the server could not load a newer one', async () => {
  render(<App />);
  await click();
  await waitUntilBusy(true);
  data = { ...old, status: 'failed' };
  await askAgain();

  await waitUntilBusy(false);
  expect(screen.getByRole('alert').textContent).toContain('Refreshing failed');
  expect(await shownNumbers()).toEqual([7]);

  await click();
  await waitUntilBusy(true);
  expect(failure()).toBeNull();
});

test('says so if the server cannot be reached, and keeps trying', async () => {
  render(<App />);
  await button();
  data = undefined;
  await click();
  await waitFor(() => {
    expect(isLost()).toBeTruthy();
  });
  expect(failure()).toBeNull();
  expect(await isBusy()).toBe(false);
  expect(await shownNumbers()).toEqual([7]);

  // Nobody clicks or returns to the page.
  data = newer;
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(await shownNumbers()).toEqual([8]);
  expect(isLost()).toBeNull();
  expect(failure()).toBeNull();
});

test('does not wait for a connection if the device is offline', async () => {
  render(<App />);
  await button();
  fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')));
  window.dispatchEvent(new Event('offline'));
  await click();
  await waitFor(() => {
    expect(failure()).toBeTruthy();
  });
  expect(await isBusy()).toBe(false);
});

test('is busy from the click on, before the server has answered', async () => {
  render(<App />);
  await button();
  fetchMock.mockImplementationOnce(() => new Promise(() => undefined));
  await click();
  await waitUntilBusy(true);
});

test('recovers if the server is away for a moment while it is loading', async () => {
  data = { ...old, status: 'loading' };
  render(<App />);
  await waitUntilBusy(true);

  data = undefined;
  await askAgain();
  await waitUntilBusy(false);
  expect(isLost()).toBeTruthy();

  data = newer;
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(await shownNumbers()).toEqual([8]);
  expect(isLost()).toBeNull();
});

test('tells screen readers when refreshing starts and what came of it', async () => {
  render(<App />);
  // Already there before, as many screen readers only announce changes of an existing element.
  const status = await screen.findByText(/^Collected Mar 5/);
  expect(status.getAttribute('role')).toBe('status');
  await click();
  await waitFor(() => {
    expect(status.textContent).toContain('Refreshing…');
  });
  data = newer;
  await askAgain();
  await waitFor(() => {
    expect(status.textContent).toMatch(/^Collected Mar 6, 2026, [^…]*$/);
  });
});

test('can try again if the server has not been able to load anything yet', async () => {
  data = { status: 'failed' };
  onRefresh.mockImplementation(() => (data = { status: 'loading' }));
  render(<App />);
  const before = await button();
  before.focus();
  await click();
  expect(await screen.findByText('Loading…')).toBeTruthy();
  expect(await isBusy()).toBe(true);

  data = { status: 'failed' };
  await askAgain();
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(document.activeElement).toBe(before);

  await click();
  await screen.findByText('Loading…');
  data = newer;
  await askAgain();
  expect(await shownNumbers()).toEqual([8]);
});

test('is missing on a server without a token', async () => {
  data = { status: 'not-configured' };
  render(<App />);
  await screen.findByRole('alert');
  expect(screen.queryByRole('button', { name: /^Refresh/ })).toBeNull();
});

test.each([
  ['rejects the request', () => Promise.resolve(new Response('', { status: 403 }))],
  ['does not get the request', () => Promise.reject(new TypeError('Failed to fetch'))],
])('says so if the server %s, although it can be reached', async (_, answer) => {
  render(<App />);
  await button();
  fetchMock.mockImplementationOnce(answer);
  await click();
  await waitFor(() => {
    expect(failure()).toBeTruthy();
  });
  expect(await isBusy()).toBe(false);
  expect(await shownNumbers()).toEqual([7]);
});

test('does not say so if only the answer was lost', async () => {
  render(<App />);
  await button();
  fetchMock.mockImplementationOnce(() => {
    data = { ...old, status: 'loading' };
    return Promise.reject(new TypeError('Failed to fetch'));
  });
  await click();
  await waitUntilBusy(true);
  await askAgain();
  expect(failure()).toBeNull();

  data = newer;
  await askAgain();
  expect(await shownNumbers()).toEqual([8]);
  expect(failure()).toBeNull();
});

test('says so also if the clock of the device is behind that of the server', async () => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  data = { status: 'ready', snapshot: { ...old.snapshot, collectedAt: tomorrow } };
  render(<App />);
  await button();
  fetchMock.mockImplementationOnce(() => Promise.resolve(new Response('', { status: 403 })));
  await click();
  await waitFor(() => {
    expect(failure()).toBeTruthy();
  });
});
