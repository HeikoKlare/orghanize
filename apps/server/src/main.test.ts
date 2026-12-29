import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'orghanize-'));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

/** Runs the real server until `use` is done, then stops it as Docker does. */
async function withServer(version: string, use: (url: string) => Promise<void>) {
  const server = spawn(process.execPath, [path.join(import.meta.dirname, 'main.ts')], {
    env: {
      DATA_DIR: folder,
      PORT: '0',
      VERSION: version,
      ENVIRONMENT: 'test',
      HOST_NAMES: 'nas.example, localhost',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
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
  await withServer('one', async (url) => {
    await fetch(`${url}/count`, { method: 'POST', headers: { origin: url } });
  });
  await withServer('two', async (url) => {
    const page = await (await fetch(url)).text();
    expect(page).toContain('two');
    expect(page).toContain('<output>1</output>');
  });
});

test('accepts the configured host names', async () => {
  await withServer('one', async (url) => {
    expect((await fetch(url.replace('127.0.0.1', 'localhost'))).status).toBe(200);
  });
});

test('stops although a phone has lost its connection in the middle of a request', async () => {
  await withServer('one', async (url) => {
    const phone = connect(Number(new URL(url).port), '127.0.0.1');
    phone.on('error', () => undefined); // the server cuts the connection
    await once(phone, 'connect');
    phone.write('GET / HTTP/1.1\r\nHost: ');
    await (await fetch(url)).text(); // by now the server has seen the first request
  });
});
