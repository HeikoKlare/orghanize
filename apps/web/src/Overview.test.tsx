// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { App } from './App.tsx';
import { fetchMock, pullRequest, respondWith, serve, shownNumbers } from './shared/test-page.ts';

const onServer = (pullRequests: object) => {
  respondWith(() => Response.json(pullRequests), 'staging');
};
const snapshot = { collectedAt: '2026-03-05T12:00:00Z', pullRequests: [pullRequest(7, 49)] };

test('waits while the server is loading for the first time, then shows the list', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  onServer({ status: 'loading' });
  render(<App />);
  expect(await screen.findByText('Staging', { exact: false })).toBeTruthy();
  expect(screen.getByText('Loading…')).toBeTruthy();

  onServer({ status: 'ready', snapshot });
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(await shownNumbers()).toEqual([7]);

  // The page does not keep asking.
  fetchMock.mockClear();
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(fetchMock).not.toHaveBeenCalled();
});

test.each(['loading', 'failed'])(
  'keeps showing the previous list if a newer one is %s',
  async (status) => {
    onServer({ status, snapshot });
    render(<App />);
    expect(await shownNumbers()).toEqual([7]);
  },
);

test('shows the ages as of now', async () => {
  serve([pullRequest(7, 100, 49)]);
  render(<App />);
  expect(await screen.findByRole('button', { name: '4 days' })).toBeTruthy();
  expect(screen.getByRole('button', { name: '2 days' })).toBeTruthy();
});

test('says that the server could not load the list', async () => {
  onServer({ status: 'failed' });
  render(<App />);
  expect((await screen.findByRole('alert')).textContent).toContain(
    'The pull requests could not be loaded from GitHub',
  );
  expect(screen.queryByText('Loading…')).toBeNull();
});

test('says what is missing on a server without a token, and where to find out more', async () => {
  onServer({ status: 'not-configured' });
  render(<App />);
  const message = await screen.findByRole('alert');
  expect(message.textContent).toContain('GITHUB_TOKEN');
  expect(message.textContent).toContain('GITHUB_USER');
  const guide = screen.getByRole('link', { name: 'guide' });
  expect(guide.getAttribute('href')).toMatch(
    /^https:\/\/github\.com\/.*deploy\/server\/README\.md/,
  );
});

test('keeps the message if nothing could be loaded at all', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  respondWith(() => new Response('Not found', { status: 404 }));
  render(<App />);
  const message = await screen.findByRole('alert');
  expect(message.textContent).toContain('Reload the page to try again');

  // Every new attempt would replace the message for a moment.
  fetchMock.mockClear();
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(fetchMock).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toBe(message);
});
