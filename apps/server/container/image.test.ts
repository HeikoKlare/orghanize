import { chmodSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { GenericContainer, Wait } from 'testcontainers';
import { afterAll, beforeAll, expect, test } from 'vitest';

// Tests the image "orghanize" as it is, so that the image workflow can publish the tested one.
const data = mkdtempSync(path.join(tmpdir(), 'orghanize-'));

beforeAll(() => {
  chmodSync(data, 0o777); // the server runs as another user
});
afterAll(() => {
  rmSync(data, { recursive: true });
});

/** Runs the image with the shared data or with a new volume of its own. */
async function start(volume: 'shared' | 'new' = 'shared') {
  const container = await new GenericContainer('orghanize')
    .withBindMounts(volume === 'shared' ? [{ source: data, target: '/data' }] : [])
    .withExposedPorts(8080)
    .withWaitStrategy(Wait.forHealthCheck())
    .start();
  // Not localhost, as only IP addresses work without configuration.
  const url = () => `http://127.0.0.1:${String(container.getMappedPort(8080))}`;
  return { container, url };
}

const page = async (url: string) => (await fetch(url)).text();

test.concurrent('runs without root and stops before Docker has to kill it', async () => {
  const { container } = await start('new');
  expect((await container.exec(['id', '-u'])).output.trim()).toBe('1000');

  const before = Date.now();
  await container.stop({ timeout: 10_000 });
  expect(Date.now() - before).toBeLessThan(5_000);
});

test.concurrent('shows the version that it was built with', async () => {
  const { container, url } = await start('new');
  expect(await page(url())).toContain(`Version: ${process.env['VERSION'] ?? 'unknown'}<`);
  await container.stop();
});

// scripts/server-deploy.test.sh tests the same with different versions.
test.concurrent('keeps the counter after a restart and in a new container', async () => {
  const old = await start();
  await fetch(`${old.url()}/count`, { method: 'POST', headers: { origin: old.url() } });
  await old.container.restart();
  expect(await page(old.url())).toContain('<output>1</output>');
  await old.container.stop();

  const { container, url } = await start();
  expect(await page(url())).toContain('<output>1</output>');
  await container.stop();
});
