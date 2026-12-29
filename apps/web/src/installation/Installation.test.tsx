// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { App } from '../App.tsx';
import { fetchMock } from '../shared/test-page.ts';

beforeEach(() => {
  vi.stubEnv('APP_VERSION', 'abc1234');
  return () => {
    vi.unstubAllEnvs();
  };
});

const respondWith = (respond: () => Response) => {
  fetchMock.mockImplementation(() => Promise.resolve(respond()));
};
const data =
  (environment: string, pullRequests: object[] = []) =>
  () =>
    Response.json({
      environment,
      status: 'ready',
      snapshot: { collectedAt: new Date(), pullRequests },
    });

/** In the part that all pages share. */
const header = () => within(screen.getByRole('banner'));

test.each([
  ['Preview', 'preview'],
  ['Staging', 'staging'],
  ['Production', 'production'],
])('shows "%s" and the version', async (name, environment) => {
  respondWith(data(environment));
  render(<App />);
  expect(await header().findByText(`${name} · Version abc1234`)).toBeTruthy();
});

test.each([
  ['is missing', () => new Response('Not found', { status: 404 })],
  ['has an unknown environment', data('Production')],
  ['is invalid', data('production', [{}])],
])(
  'shows the version, but does not guess where it is running if the data %s',
  async (_, respond) => {
    respondWith(respond);
    render(<App />);
    expect(await header().findByText('Unknown site · Version abc1234')).toBeTruthy();
  },
);

test('shows only the version until it knows where it is running', () => {
  fetchMock.mockReturnValue(new Promise(() => undefined));
  render(<App />);
  expect(header().getByText('Version abc1234')).toBeTruthy();
});
