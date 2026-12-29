// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { App } from './App.tsx';
import { fetchMock, pullRequest, shownNumbers } from './shared/test-page.ts';

const respondWith = (data: object) => {
  fetchMock.mockImplementation(() => Promise.resolve(Response.json(data)));
};
const onServer = (fields: object) => {
  respondWith({ environment: 'staging', ...fields });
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
