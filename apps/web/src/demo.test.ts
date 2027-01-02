import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pullRequestSnapshotStateSchema } from '@orghanize/core';
import { build, createServer } from 'vite';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { testSnapshot } from '../../../e2e/snapshot.ts';

const root = path.join(import.meta.dirname, '..');
const collected = JSON.stringify({
  status: 'ready',
  snapshot: { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] },
});

/** Takes the place of the folder with the collected data. */
let publicDir: string;
let file: string;
beforeEach(async () => {
  publicDir = await mkdtemp(path.join(tmpdir(), 'demo-'));
  file = path.join(publicDir, 'pull-requests.json');
  await writeFile(file, collected);
});
afterEach(async () => {
  await rm(publicDir, { recursive: true });
});

async function loadPullRequests(mode: string) {
  const server = await createServer({
    root,
    publicDir,
    // Sharing the cache would break a development server that is already running.
    cacheDir: path.join(publicDir, '.vite'),
    mode,
    logLevel: 'error',
    server: { port: 0, host: '127.0.0.1' },
    // Only the answer matters here, not the app.
    optimizeDeps: { noDiscovery: true },
  });
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('No port');
    const response = await fetch(`http://127.0.0.1:${String(address.port)}/pull-requests.json`);
    return pullRequestSnapshotStateSchema.parse(await response.json());
  } finally {
    await server.close();
  }
}

test('the demo shows the invented pull requests of the browser tests, not collected ones', async () => {
  const start = Date.now();
  const state = await loadPullRequests('demo');
  if (state.status !== 'ready') throw new Error(`Unexpected status: ${state.status}`);

  const titles = state.snapshot.pullRequests.map(({ title }) => title);
  expect(titles).toEqual(testSnapshot.pullRequests.map(({ title }) => title));
  const halfAnHour = 30 * 60 * 1000;
  expect(Date.parse(state.snapshot.collectedAt)).toBeGreaterThanOrEqual(start - halfAnHour);
  expect(await readFile(file, 'utf8')).toBe(collected);
});

test('the development server shows the collected pull requests', async () => {
  expect(await loadPullRequests('development')).toEqual(JSON.parse(collected));
});

test('the built site contains no invented pull requests, even in demo mode', async () => {
  const result = await build({
    root,
    publicDir,
    mode: 'demo',
    logLevel: 'error',
    build: { write: false },
  });
  const built = JSON.stringify(result);
  expect(built).toContain('pull-requests.json');
  for (const { title } of testSnapshot.pullRequests) expect(built).not.toContain(title);
});
