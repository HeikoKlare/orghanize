import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'orghanize-'));
  const collected = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };
  writeFileSync(path.join(folder, 'snapshot.json'), JSON.stringify(collected));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

const start = (environment: Record<string, string>) =>
  spawn(process.execPath, [path.join(import.meta.dirname, 'main.ts')], {
    env: { DATA_DIR: folder, SITE_DIR: folder, PORT: '0', ...environment },
  });

/** Runs the real server until `use` is done, then stops it as Docker does. */
async function withServer(use: (url: string) => Promise<void>) {
  const server = start({ ENVIRONMENT: 'staging', HOST_NAMES: 'server.example, localhost' });
  server.stderr.pipe(process.stderr);
  const exit = once(server, 'exit');
  try {
    const [output] = (await Promise.race([
      once(server.stdout, 'data'),
      exit.then(() => {
        throw new Error('The server stopped before it was ready.');
      }),
    ])) as [Buffer];
    const port = /port (\d+)/.exec(output.toString())?.[1];
    await use(`http://127.0.0.1:${String(port)}`);
  } finally {
    server.kill('SIGTERM');
  }
  expect(await exit).toEqual([0, null]);
}

test('keeps the counter when a new version replaces the old one', async () => {
  await withServer(async (url) => {
    await fetch(`${url}/count`, { method: 'POST', headers: { origin: url } });
  });
  await withServer(async (url) => {
    expect(await (await fetch(`${url}/count`)).text()).toBe('1');
  });
});

test('says which installation it is and accepts the configured host names', async () => {
  await withServer(async (url) => {
    const named = url.replace('127.0.0.1', 'localhost');
    expect(await (await fetch(`${named}/snapshot.json`)).json()).toMatchObject({
      environment: 'staging',
    });
  });
});

test('refuses to start if it is not told which installation it is', async () => {
  const server = start({});
  let errors = '';
  server.stderr.on('data', (data: Buffer) => (errors += data.toString()));
  expect(await once(server, 'close')).toEqual([1, null]);
  expect(errors).toContain('Set ENVIRONMENT to staging or production.');
});

test('stops although a phone has lost its connection in the middle of a request', async () => {
  await withServer(async (url) => {
    const phone = connect(Number(new URL(url).port), '127.0.0.1');
    phone.on('error', () => undefined); // the server cuts the connection
    await once(phone, 'connect');
    phone.write('GET / HTTP/1.1\r\nHost: ');
    await (await fetch(url)).text(); // by now the server has seen the first request
  });
});
