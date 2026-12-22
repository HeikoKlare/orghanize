// @vitest-environment jsdom
import type { Snapshot } from '@orghanize/core';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from './App.tsx';

const hour = 60 * 60 * 1000;

function pullRequest(number: number, hoursOpen: number) {
  return {
    number,
    title: `Change ${String(number)}`,
    url: `https://github.com/octo-org/tools/pull/${String(number)}`,
    repository: 'octo-org/tools',
    createdAt: new Date(Date.now() - hoursOpen * hour).toISOString(),
  };
}

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function serve(snapshot: Snapshot) {
  fetchMock.mockImplementation(() => Promise.resolve(Response.json(snapshot)));
}

/** The rows of the table without the header. */
const findRows = async () => (await screen.findAllByRole('row')).slice(1);

test('shows the app name as the page heading', () => {
  serve({ pullRequests: [] });
  render(<App />);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('orGHanize');
});

test('shows title, number, repository and age, linked to GitHub', async () => {
  serve({ pullRequests: [pullRequest(7, 49)] });
  render(<App />);

  const [row] = await findRows();
  if (!row) throw new Error('No row');
  const link = within(row).getByRole('link', { name: 'Change 7 #7' });
  expect(link.getAttribute('href')).toBe('https://github.com/octo-org/tools/pull/7');
  expect(within(row).getByText('octo-org/tools')).toBeTruthy();
  expect(within(row).getByText('2 days')).toBeTruthy();
});

test('shows ages under 48 hours in hours', async () => {
  serve({ pullRequests: [pullRequest(7, 47)] });
  render(<App />);
  expect(await screen.findByText('47 hours')).toBeTruthy();
});

test('shows the oldest pull request first', async () => {
  serve({ pullRequests: [pullRequest(1, 5), pullRequest(2, 100), pullRequest(3, 50)] });
  render(<App />);

  const links = (await findRows()).map((row) => within(row).getByRole('link').textContent);
  expect(links).toEqual(['Change 2 #2', 'Change 3 #3', 'Change 1 #1']);
});

test('says so if there is no open pull request', async () => {
  serve({ pullRequests: [] });
  render(<App />);
  expect(await screen.findByText('No open pull requests')).toBeTruthy();
  expect(screen.queryByRole('table')).toBeNull();
});

test.each([
  ['missing', () => new Response('Not found', { status: 404 })],
  ['invalid', () => Response.json({ pullRequests: [{ title: 'Change' }] })],
])('does not claim that there are no pull requests if the data is %s', async (_, respond) => {
  fetchMock.mockImplementation(() => Promise.resolve(respond()));
  render(<App />);
  expect((await screen.findByRole('alert')).textContent).toContain('could not be loaded');
  expect(screen.queryByText('No open pull requests')).toBeNull();
});
