// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { App } from './App.tsx';
import { fetchMock, serve } from './shared/test-page.ts';

test('shows the app name as the page heading', () => {
  serve([]);
  render(<App />);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('orGHanize');
});

test('says so if there is no open pull request', async () => {
  serve([]);
  render(<App />);
  expect(await screen.findByText('No open pull requests')).toBeTruthy();
  expect(screen.queryByRole('table')).toBeNull();
});

test.each([
  ['missing', () => new Response('Not found', { status: 404 })],
  [
    'invalid',
    () =>
      Response.json({
        environment: 'preview',
        status: 'ready',
        snapshot: { collectedAt: new Date(), pullRequests: [{}] },
      }),
  ],
])('does not claim that there are no pull requests if the data is %s', async (_, respond) => {
  fetchMock.mockImplementation(() => Promise.resolve(respond()));
  render(<App />);
  expect((await screen.findByRole('alert')).textContent).toContain('could not be loaded');
  expect(screen.queryByText('No open pull requests')).toBeNull();
});
