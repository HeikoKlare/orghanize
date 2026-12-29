import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { GenericContainer, Wait } from 'testcontainers';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { testSnapshot } from '../../../e2e/snapshot.ts';

// Tests the image "orghanize" as it is, so that the image workflow can publish the tested one.
const data = mkdtempSync(path.join(tmpdir(), 'orghanize-'));

beforeAll(() => {
  chmodSync(data, 0o777); // the server runs as another user
});
afterAll(() => {
  rmSync(data, { recursive: true });
});

/** Runs the image with invented pull requests, and with the shared data or a new volume. */
async function start(volume: 'shared' | 'new' = 'shared') {
  const container = await new GenericContainer('orghanize')
    .withEnvironment({ ENVIRONMENT: 'staging' })
    .withCopyContentToContainer([
      { content: JSON.stringify(testSnapshot), target: '/app/apps/web/dist/snapshot.json' },
    ])
    .withBindMounts(volume === 'shared' ? [{ source: data, target: '/data' }] : [])
    .withExposedPorts(8080)
    .withWaitStrategy(Wait.forHealthCheck())
    .start();
  // Not localhost, as only IP addresses work without configuration.
  const url = () => `http://127.0.0.1:${String(container.getMappedPort(8080))}`;
  return { container, url };
}

const count = async (url: string, origin = url) =>
  fetch(`${url}/count`, { method: 'POST', headers: { origin } });
const counted = async (url: string) => (await fetch(`${url}/count`)).text();

test.concurrent('shows the pull requests, "Staging" and its version in a browser', async () => {
  const { container, url } = await start('new');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    const foreign: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('request', (request) => {
      if (!/^data:/.test(request.url()) && new URL(request.url()).origin !== url()) {
        foreign.push(request.url());
      }
    });
    await page.goto(url());

    const links = page.getByRole('table', { name: 'Pull requests' }).getByRole('link');
    await links.first().waitFor();
    expect((await links.allTextContents()).join()).toContain('Add a list of open pull requests');
    expect(await links.count()).toBe(testSnapshot.pullRequests.length);

    const version = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' });
    expect(await page.getByRole('banner').textContent()).toContain(
      `Staging · Version ${version.trim()}`,
    );
    expect(errors).toEqual([]);
    expect(foreign).toEqual([]);
  } finally {
    await browser.close();
    await container.stop();
  }
});

test.concurrent('runs without root and stops before Docker has to kill it', async () => {
  const { container } = await start('new');
  expect((await container.exec(['id', '-u'])).output.trim()).toBe('1000');

  const before = Date.now();
  await container.stop({ timeout: 10_000 });
  expect(Date.now() - before).toBeLessThan(5_000);
});

test.concurrent('keeps stored data after a restart and in a new container', async () => {
  const old = await start();
  expect((await count(old.url())).status).toBe(200);
  expect((await count(old.url(), 'https://evil.example')).status).toBe(403);
  await old.container.restart();
  expect(await counted(old.url())).toBe('1');
  await old.container.stop();

  const { container, url } = await start();
  expect(await counted(url())).toBe('1');
  await container.stop();
});
