// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { App } from '../App.tsx';
import { fetchMock } from '../shared/test-page.ts';

beforeEach(() => {
  vi.stubEnv('VITE_VERSION', 'abc1234');
  return () => {
    vi.unstubAllEnvs();
  };
});

const respondWith = (respond: () => Response) => {
  fetchMock.mockImplementation(() => Promise.resolve(respond()));
};
const snapshot = (fields: object) => () =>
  Response.json({ collectedAt: new Date(), pullRequests: [], ...fields });

/** In the part that all pages share. */
const header = () => within(screen.getByRole('banner'));

test.each([
  ['Preview', {}],
  ['Staging', { environment: 'staging' }],
  ['Production', { environment: 'production' }],
])('shows "%s" and the version', async (name, fields) => {
  respondWith(snapshot(fields));
  render(<App />);
  expect(await header().findByText(`${name} · Version abc1234`)).toBeTruthy();
});

test.each([
  ['is missing', () => new Response('Not found', { status: 404 })],
  ['has an unknown environment', snapshot({ environment: 'Production' })],
  ['is invalid', snapshot({ environment: 'production', pullRequests: [{}] })],
])('shows the version, but does not guess where it is running if the data %s', async (_, data) => {
  respondWith(data);
  render(<App />);
  expect(await header().findByText('Unknown site · Version abc1234')).toBeTruthy();
});

test('shows only the version until it knows where it is running', () => {
  fetchMock.mockReturnValue(new Promise(() => undefined));
  render(<App />);
  expect(header().getByText('Version abc1234')).toBeTruthy();
});
