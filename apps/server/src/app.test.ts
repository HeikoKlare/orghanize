import { afterEach, beforeEach, expect, test } from 'vitest';
import { createApp } from './app.ts';
import { openCounter } from './counter.ts';

const home = '192.168.1.2:8081';
const options = { environment: 'staging', hostNames: ['NAS.example.ts.net'], version: 'abc1234' };

let counter: ReturnType<typeof openCounter>;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  counter = openCounter(':memory:');
  app = createApp({ ...options, counter });
});
afterEach(() => {
  counter.close();
});

const request = (url: string, { host = home, method = 'GET', headers = {} } = {}) =>
  app.request(url, { method, headers: { host, ...headers } });

test('shows the environment, the version and the counter', async () => {
  const response = await request('/');
  const page = await response.text();
  expect(response.status).toBe(200);
  expect(page).toContain('staging');
  expect(page).toContain('abc1234');
  expect(page).toContain('<output>0</output>');
});

test('opening the page does not count', async () => {
  await request('/');
  expect(counter.value()).toBe(0);
});

test('the button counts and leads back to the page', async () => {
  const headers = { origin: `http://${home}` };
  const response = await request('/count', { method: 'POST', headers });
  expect(response.status).toBe(303);
  expect(response.headers.get('location')).toBe('/');
  expect(await (await request('/')).text()).toContain('<output>1</output>');
});

test('is never cached, so that an update shows at once', async () => {
  expect((await request('/')).headers.get('cache-control')).toBe('no-store');
});

test('forbids scripts and foreign content', async () => {
  const { headers } = await request('/');
  expect(headers.get('content-security-policy')).toContain("default-src 'none'");
});

test.each([
  ['GET', '/count'],
  ['POST', '/'],
  ['GET', '/unknown'],
])('answers %s %s with 404', async (method, url) => {
  const response = await request(url, { method, headers: { origin: `http://${home}` } });
  expect(response.status).toBe(404);
  expect(counter.value()).toBe(0);
});

test.each([
  '192.168.1.2:8081',
  '127.0.0.1:8080',
  '[::1]:8080',
  'nas.example.ts.net',
  'nas.example.ts.net:8443',
  'Nas.Example.ts.net',
])('can be opened as %s', async (host) => {
  expect((await request('/', { host })).status).toBe(200);
});

test.each([
  'evil.example',
  'nas.example.ts.net.evil.example',
  'evil-nas.example.ts.net',
  '192.168.1.2.evil.example',
  'localhost:8080',
  'not a host',
  '',
])('rejects the host name "%s", also for changes', async (host) => {
  expect((await request('/', { host })).status).toBe(403);
  const change = { host, method: 'POST', headers: { origin: `http://${host}` } };
  expect((await request('/count', change)).status).toBe(403);
  expect(counter.value()).toBe(0);
});

test('rejects a broken host name also if none is configured', async () => {
  app = createApp({ ...options, counter, hostNames: [''] });
  expect((await request('/', { host: 'not a host' })).status).toBe(403);
  expect((await request('/')).status).toBe(200);
});

test('understands configured host names that were copied with more than the name', async () => {
  const hostNames = ['https://one.example:8443/', 'http://two.example', 'three.example:8080'];
  app = createApp({ ...options, counter, hostNames });
  for (const host of ['one.example:8443', 'two.example', 'three.example']) {
    expect((await request('/', { host })).status, host).toBe(200);
  }
  expect((await request('/', { host: 'https' })).status).toBe(403);
});

test.each([
  [home, `http://${home}`],
  ['nas.example.ts.net:8443', 'https://nas.example.ts.net:8443'],
])('accepts changes of its own page on %s', async (host, origin) => {
  expect((await request('/count', { host, method: 'POST', headers: { origin } })).status).toBe(303);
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
