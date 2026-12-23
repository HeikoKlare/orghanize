import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createApp } from './app.ts';
import { openCounter } from './counter.ts';

let counter: ReturnType<typeof openCounter>;
let app: ReturnType<typeof createApp>;
let url: string;

beforeEach(async () => {
  counter = openCounter(':memory:');
  app = createApp({ counter, environment: 'staging', version: 'abc1234' });
  await new Promise<void>((resolve) => app.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${String((app.address() as AddressInfo).port)}`;
});
afterEach(async () => {
  await new Promise((resolve) => app.close(resolve));
  counter.close();
});

test('shows the environment, the version and the counter', async () => {
  const response = await fetch(url);
  const page = await response.text();
  expect(response.status).toBe(200);
  expect(page).toContain('staging');
  expect(page).toContain('abc1234');
  expect(page).toContain('<output>0</output>');
});

test('opening the page does not count', async () => {
  await fetch(url);
  expect(counter.value()).toBe(0);
});

test('the button counts and leads back to the page', async () => {
  const response = await fetch(`${url}/count`, { method: 'POST' });
  expect(response.url).toBe(`${url}/`);
  expect(await response.text()).toContain('<output>1</output>');
});

test('is never cached, so that an update shows at once', async () => {
  const response = await fetch(url);
  expect(response.headers.get('cache-control')).toBe('no-store');
});

test('forbids scripts and foreign content', async () => {
  const response = await fetch(url);
  expect(response.headers.get('content-security-policy')).toContain("default-src 'none'");
});

test.each([
  ['GET', '/count'],
  ['POST', '/'],
  ['GET', '/unknown'],
])('answers %s %s with 404', async (method, path) => {
  const response = await fetch(url + path, { method });
  expect(response.status).toBe(404);
  expect(counter.value()).toBe(0);
});
