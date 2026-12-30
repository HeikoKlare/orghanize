import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type RequestListener } from 'node:http';
import { connect, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { PullRequestSnapshotState } from '@orghanize/core';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'orghanize-'));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

const start = (environment: Record<string, string>) =>
  spawn(process.execPath, [path.join(import.meta.dirname, 'main.ts')], {
    env: { DATA_DIR: folder, SITE_DIR: folder, PORT: '0', ...environment },
  });

/** Runs the real server until `use` is done, then stops it as Docker does. Returns its output. */
async function withServer(
  use: (url: string, output: () => string) => Promise<void>,
  environment = {},
) {
  const server = start({
    ENVIRONMENT: 'staging',
    HOST_NAMES: 'server.example, localhost',
    ...environment,
  });
  let log = '';
  for (const stream of [server.stdout, server.stderr]) {
    stream.on('data', (data: Buffer) => (log += data.toString()));
  }
  const exit = once(server, 'exit');
  try {
    const [output] = (await Promise.race([
      once(server.stdout, 'data'),
      exit.then(() => {
        throw new Error('The server stopped before it was ready.');
      }),
    ])) as [Buffer];
    const port = /port (\d+)/.exec(output.toString())?.[1];
    await use(`http://127.0.0.1:${String(port)}`, () => log);
  } finally {
    server.kill('SIGTERM');
  }
  expect(await exit, log).toEqual([0, null]);
  return log;
}

/** Runs a server in place of GitHub, and passes the settings that lead to it. */
async function withGithub(
  answer: RequestListener,
  use: (settings: Record<string, string>) => Promise<void>,
) {
  const github = createServer(answer).listen(0, '127.0.0.1');
  await once(github, 'listening');
  const { port } = github.address() as AddressInfo;
  try {
    await use({
      GITHUB_API_URL: `http://127.0.0.1:${String(port)}`,
      GITHUB_USER: 'octocat',
      GITHUB_TOKEN: 'secret-token',
    });
  } finally {
    github.closeAllConnections();
    github.close();
  }
}

const loadPullRequests = async (url: string) =>
  (await (await fetch(`${url}/pull-requests.json`)).json()) as PullRequestSnapshotState;

const noPullRequests = {
  data: {
    search: { issueCount: 0, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
  },
};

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
    expect(await (await fetch(`${named}/installation.json`)).json()).toEqual({
      environment: 'staging',
    });
  });
});

test('says in production which release it is', async () => {
  await withServer(
    async (url) => {
      expect(await (await fetch(`${url}/installation.json`)).json()).toEqual({
        environment: 'production',
        release: 'v0.0.1',
      });
    },
    { ENVIRONMENT: 'production', RELEASE: 'v0.0.1' },
  );
});

test('refuses to start if it is not told which installation it is', async () => {
  const server = start({});
  let errors = '';
  server.stderr.on('data', (data: Buffer) => (errors += data.toString()));
  expect(await once(server, 'close')).toEqual([1, null]);
  expect(errors).toContain('Set ENVIRONMENT to staging or production.');
});

test('refuses to start in production without a release', async () => {
  const server = start({ ENVIRONMENT: 'production', RELEASE: '' });
  let errors = '';
  server.stderr.on('data', (data: Buffer) => (errors += data.toString()));
  expect(await once(server, 'close')).toEqual([1, null]);
  expect(errors).toContain('Set RELEASE to the version that is in production.');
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

test('loads the pull requests from GitHub after the start', async () => {
  const authorizations: unknown[] = [];
  await withGithub(
    (request, response) => {
      authorizations.push(request.headers.authorization);
      response.setHeader('content-type', 'application/json').end(JSON.stringify(noPullRequests));
    },
    async (settings) => {
      const before = new Date().toISOString();
      const log = await withServer(
        async (url) => {
          await vi.waitFor(async () => {
            const data = await loadPullRequests(url);
            expect(data.status === 'ready' && data.snapshot.collectedAt >= before).toBe(true);
          }, 3000);
        },
        { ...settings, GITHUB_TOKEN: ' secret-token ' },
      );
      expect(authorizations).toEqual(['token secret-token']);
      expect(log).not.toContain('secret-token');
    },
  );
});

test('loads them again when that is requested', async () => {
  let requests = 0;
  await withGithub(
    (_, response) => {
      requests += 1;
      response.setHeader('content-type', 'application/json').end(JSON.stringify(noPullRequests));
    },
    async (settings) => {
      await withServer(async (url) => {
        const isReady = () =>
          vi.waitFor(async () => {
            expect((await loadPullRequests(url)).status).toBe('ready');
          }, 3000);
        await isReady();
        await fetch(`${url}/refresh`, { method: 'POST', headers: { origin: url } });
        await isReady();
        expect(requests).toBe(2);
      }, settings);
    },
  );
});

test('says that loading failed if GitHub rejects the token, and does not log it', async () => {
  await withGithub(
    (_, response) => {
      response
        .writeHead(401, { 'content-type': 'application/json' })
        .end(JSON.stringify({ message: 'Bad credentials' }));
    },
    async (settings) => {
      const log = await withServer(async (url, output) => {
        await vi.waitFor(() => {
          expect(output()).toContain('Loading the pull requests failed: Bad credentials');
        }, 3000);
        expect(await loadPullRequests(url)).toEqual({ status: 'failed' });
      }, settings);
      expect(log).not.toContain('secret-token');
    },
  );
});

test('says that it is loading while GitHub does not answer, and can still be stopped', async () => {
  let stopped = 0;
  await withGithub(
    () => undefined,
    async (settings) => {
      await withServer(async (url) => {
        expect(await loadPullRequests(url)).toEqual({ status: 'loading' });
        stopped = Date.now();
      }, settings);
      expect(Date.now() - stopped).toBeLessThan(3000);
    },
  );
});

test('asks nobody without a token, and says so', async () => {
  let asked = false;
  await withGithub(
    (_, response) => {
      asked = true;
      response.end();
    },
    async (settings) => {
      const log = await withServer(
        async (url) => {
          await new Promise((resolve) => setTimeout(resolve, 200));
          expect(await loadPullRequests(url)).toEqual({ status: 'not-configured' });
        },
        { ...settings, GITHUB_TOKEN: '' },
      );
      expect(asked).toBe(false);
      expect(log).not.toContain('Loading the pull requests');
    },
  );
});

test('says that it is not configured if the user is missing next to the token', async () => {
  const log = await withServer(
    async (url) => {
      expect(await loadPullRequests(url)).toEqual({ status: 'not-configured' });
    },
    { GITHUB_TOKEN: 'secret-token' },
  );
  expect(log).toContain('GITHUB_USER or GITHUB_TOKEN is missing');
  expect(log).not.toContain('secret-token');
});
