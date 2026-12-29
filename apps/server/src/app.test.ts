import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Snapshot } from '@orghanize/core';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createApp } from './app.ts';
import { openCounter } from './counter.ts';
import { createLiveSnapshot } from './live-snapshot.ts';

const collected: Snapshot = {
  collectedAt: '2026-12-24T12:00:00Z',
  environment: 'staging',
  pullRequests: [],
};
const home = '192.168.1.2:8081';

const load = vi.fn<() => Promise<Snapshot>>();
let snapshot: ReturnType<typeof createLiveSnapshot>;
let counter: ReturnType<typeof openCounter>;
let app: ReturnType<typeof createApp>;
let site: string;

beforeEach(() => {
  site = mkdtempSync(path.join(tmpdir(), 'orghanize-'));
  mkdirSync(path.join(site, 'assets'));
  writeFileSync(path.join(site, 'index.html'), '<title>orGHanize</title>');
  writeFileSync(path.join(site, 'assets', 'index-abc.js'), 'start()');
  writeFileSync(path.join(site, 'snapshot.json'), 'as collected');
  counter = openCounter(':memory:');
  load.mockReset();
  vi.spyOn(console, 'log').mockReturnValue();
  vi.spyOn(console, 'error').mockReturnValue();
  snapshot = createLiveSnapshot(collected, load);
  app = createApp({ counter, hostNames: ['SERVER.example.net'], site, snapshot });
});
afterEach(() => {
  counter.close();
  rmSync(site, { recursive: true });
});

const request = (url: string, { host = home, method = 'GET', headers = {} } = {}) =>
  app.request(url, { method, headers: { host, ...headers } });

test('serves the web app', async () => {
  const page = await request('/');
  expect(page.status).toBe(200);
  expect(page.headers.get('content-type')).toContain('text/html');
  expect(await page.text()).toBe('<title>orGHanize</title>');

  const script = await request('/assets/index-abc.js');
  expect(script.headers.get('content-type')).toContain('text/javascript');
  expect(await script.text()).toBe('start()');
});

test('serves the data of this installation instead of the collected file', async () => {
  const response = await request('/snapshot.json');
  expect(await response.json()).toEqual({ ...collected, canRefresh: true, isRefreshing: false });
});

const refresh = (origin = `http://${home}`) =>
  request('/refresh', { method: 'POST', headers: { origin } });

test('loads the list when it is refreshed, and keeps it', async () => {
  const collectedAt = '2026-12-25T12:00:00Z';
  load.mockResolvedValue({ collectedAt, pullRequests: [] });
  const expected = { ...collected, collectedAt, canRefresh: true, isRefreshing: false };

  const response = await refresh();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(expected);
  expect(await (await request('/snapshot.json')).json()).toEqual(expected);
});

test('says that refreshing failed without details, and keeps the list', async () => {
  load.mockRejectedValue(new Error('secret-token is wrong'));

  const response = await refresh();
  expect(response.status).toBe(502);
  expect(await response.text()).toBe('The pull requests could not be loaded from GitHub.');
  expect(await (await request('/snapshot.json')).json()).toMatchObject(collected);
});

test('cannot be refreshed without a token', async () => {
  app = createApp({ counter, hostNames: [], site, snapshot: createLiveSnapshot(collected) });
  expect((await refresh()).status).toBe(404);
});

test('foreign websites and links cannot refresh the list', async () => {
  expect((await refresh('https://evil.example')).status).toBe(403);
  expect((await request('/refresh')).status).toBe(404);
  expect(load).not.toHaveBeenCalled();
});

test('an update shows at once, as only files with a new name per version are cached', async () => {
  for (const url of ['/', '/snapshot.json', '/count', '/assets/missing.js']) {
    expect((await request(url)).headers.get('cache-control'), url).toBe('no-store');
  }
  const script = await request('/assets/index-abc.js');
  expect(script.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
});

test('other websites cannot embed the app, and browsers do not guess types', async () => {
  for (const url of ['/', '/snapshot.json', '/missing']) {
    const { headers } = await request(url);
    expect(headers.get('content-security-policy'), url).toBe("frame-ancestors 'none'");
    expect(headers.get('x-content-type-options'), url).toBe('nosniff');
  }
});

test('counts, to test the storage', async () => {
  expect(await (await request('/count')).text()).toBe('0');
  const response = await request('/count', {
    method: 'POST',
    headers: { origin: `http://${home}` },
  });
  expect(await response.text()).toBe('1');
  expect(await (await request('/count')).text()).toBe('1');
});

test.each([
  ['GET', '/unknown'],
  ['POST', '/'],
  ['GET', '/%2e%2e/package.json'],
])('answers %s %s with 404', async (method, url) => {
  const response = await request(url, { method, headers: { origin: `http://${home}` } });
  expect(response.status).toBe(404);
});

test.each([
  '192.168.1.2:8081',
  '127.0.0.1:8080',
  '[::1]:8080',
  'server.example.net',
  'server.example.net:8443',
  'Server.Example.net',
])('can be opened as %s', async (host) => {
  expect((await request('/', { host })).status).toBe(200);
});

test.each([
  'evil.example',
  'server.example.net.evil.example',
  'evil-server.example.net',
  '192.168.1.2.evil.example',
  'localhost:8080',
  'not a host',
  '',
])('rejects the host name "%s", also for data and changes', async (host) => {
  for (const url of ['/', '/snapshot.json']) {
    expect((await request(url, { host })).status).toBe(403);
  }
  const change = { host, method: 'POST', headers: { origin: `http://${host}` } };
  expect((await request('/count', change)).status).toBe(403);
  expect(counter.value()).toBe(0);
});

test('rejects a broken host name also if none is configured', async () => {
  app = createApp({ counter, hostNames: [''], site, snapshot });
  expect((await request('/', { host: 'not a host' })).status).toBe(403);
  expect((await request('/')).status).toBe(200);
});

test('understands configured host names that were copied with more than the name', async () => {
  const hostNames = ['https://one.example:8443/', 'http://two.example', 'three.example:8080'];
  app = createApp({ counter, hostNames, site, snapshot });
  for (const host of ['one.example:8443', 'two.example', 'three.example']) {
    expect((await request('/', { host })).status, host).toBe(200);
  }
  expect((await request('/', { host: 'https' })).status).toBe(403);
});

test.each([
  [home, `http://${home}`],
  ['server.example.net:8443', 'https://server.example.net:8443'],
])('accepts changes of its own page on %s', async (host, origin) => {
  expect((await request('/count', { host, method: 'POST', headers: { origin } })).status).toBe(200);
});

test.each([
  ['a foreign website', { origin: 'https://evil.example' }],
  ['a similar address', { origin: `http://${home}.evil.example` }],
  ['the other installation on the same machine', { origin: 'http://192.168.1.2:8080' }],
  ['a page that hides its address', { origin: 'null' }],
  ['an unknown sender', {}],
  [
    'a foreign website that sends JSON',
    { origin: 'https://evil.example', 'content-type': 'application/json' },
  ],
])('rejects changes from %s', async (_, headers) => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    expect((await request('/count', { method, headers })).status).toBe(403);
  }
  expect(counter.value()).toBe(0);
});
