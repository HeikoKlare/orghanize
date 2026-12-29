import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { GenericContainer, Wait } from 'testcontainers';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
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
async function start(volume: 'shared' | 'new' = 'shared', environment = {}) {
  const container = await new GenericContainer('orghanize')
    .withEnvironment({ ENVIRONMENT: 'staging', ...environment })
    .withExtraHosts([{ host: 'github.test', ipAddress: 'host-gateway' }])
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

/** What GitHub answers if the user has a single pull request. */
const fromGithub = {
  id: 'PR_1',
  number: 1,
  url: 'https://github.com/octo-org/tools/pull/1',
  createdAt: '2026-12-01T12:00:00Z',
  isDraft: false,
  timelineItems: { nodes: [] },
  headRefOid: 'head',
  author: { login: 'octocat' },
  reviews: { totalCount: 0, pageInfo: { hasPreviousPage: false, startCursor: null }, nodes: [] },
  repository: { nameWithOwner: 'octo-org/tools', visibility: 'PUBLIC', isFork: false },
};

test.concurrent('shows the pull requests from GitHub after the start and a refresh', async () => {
  let title = 'Loaded after the start';
  const pageInfo = { hasNextPage: false, endCursor: null };
  const github = createServer((_, response) => {
    const nodes = [{ ...fromGithub, title }];
    const answer = { data: { search: { issueCount: 1, pageInfo, nodes } } };
    response.setHeader('content-type', 'application/json').end(JSON.stringify(answer));
  }).listen(0);
  await once(github, 'listening');
  const { port } = github.address() as AddressInfo;
  const { container, url } = await start('new', {
    GITHUB_API_URL: `http://github.test:${String(port)}`,
    GITHUB_USER: 'octocat',
    GITHUB_TOKEN: 'test-token',
  });
  const browser = await chromium.launch();
  try {
    await vi.waitFor(async () => {
      const text = await (await fetch(`${url()}/snapshot.json`)).text();
      expect(text).toContain('Loaded after the start');
      expect(text).not.toContain('Add a list of open pull requests');
    }, 10_000);

    const page = await browser.newPage();
    await page.goto(url());
    await page.getByRole('link', { name: 'Loaded after the start' }).waitFor();
    title = 'Loaded by the refresh';
    await page.getByRole('button', { name: 'Refresh' }).click();
    await page.getByRole('link', { name: 'Loaded by the refresh' }).waitFor();
  } finally {
    await browser.close();
    await container.stop();
    github.close();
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
