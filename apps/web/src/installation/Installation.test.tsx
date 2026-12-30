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

const respondWithInstallation = (respond: () => Response) => {
  fetchMock.mockImplementation((url) =>
    Promise.resolve(
      url === './installation.json' ? respond() : new Response('Not found', { status: 404 }),
    ),
  );
};

/** In the part that all pages share. */
const header = () => within(screen.getByRole('banner'));

test.each([
  ['Preview', 'preview'],
  ['Staging', 'staging'],
])('shows "%s" and the version, also without pull requests', async (name, environment) => {
  respondWithInstallation(() => Response.json({ environment }));
  render(<App />);
  expect(await header().findByText(`${name} · Version abc1234`)).toBeTruthy();
});

test('shows the release in production instead of the commit', async () => {
  respondWithInstallation(() => Response.json({ environment: 'production', release: 'v0.0.1' }));
  render(<App />);
  expect(await header().findByText('Production · Version v0.0.1')).toBeTruthy();
});

test.each([
  ['missing', () => new Response('Not found', { status: 404 })],
  ['unknown', () => Response.json({ environment: 'Production' })],
  ['production without a release', () => Response.json({ environment: 'production' })],
])('shows the version, but does not guess if the environment is %s', async (_, respond) => {
  respondWithInstallation(respond);
  render(<App />);
  expect(await header().findByText('Unknown site · Version abc1234')).toBeTruthy();
});

test('shows only the version until it knows where it is running', () => {
  fetchMock.mockReturnValue(new Promise(() => undefined));
  render(<App />);
  expect(header().getByText('Version abc1234')).toBeTruthy();
});
