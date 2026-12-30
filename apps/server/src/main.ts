import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { serve } from '@hono/node-server';
import type { Installation } from '@orghanize/core';
import { fetchPullRequestSnapshot } from '@orghanize/github';
import { createApp } from './app.ts';
import { openCounter } from './counter.ts';
import { createLivePullRequests } from './live-pull-requests.ts';

const {
  DATA_DIR = '.',
  PORT = '8080',
  ENVIRONMENT,
  RELEASE = '',
  HOST_NAMES = '',
  SITE_DIR = path.join(import.meta.dirname, '../../web/dist'),
  GITHUB_USER = '',
  GITHUB_TOKEN = '',
  GITHUB_API_URL,
} = process.env;
if (ENVIRONMENT !== 'staging' && ENVIRONMENT !== 'production') {
  throw new Error('Set ENVIRONMENT to staging or production.');
}
if (ENVIRONMENT === 'production' && !RELEASE) {
  throw new Error('Set RELEASE to the version that is in production.');
}
const installation: Installation =
  ENVIRONMENT === 'production'
    ? { environment: ENVIRONMENT, release: RELEASE }
    : { environment: ENVIRONMENT };
const user = GITHUB_USER.trim();
const token = GITHUB_TOKEN.trim();

const live =
  token && user
    ? createLivePullRequests(() => fetchPullRequestSnapshot(user, token, GITHUB_API_URL))
    : undefined;
if (live) {
  void live.refresh();
} else {
  console.error('The pull requests are not loaded, as GITHUB_USER or GITHUB_TOKEN is missing.');
}

const counter = openCounter(path.join(DATA_DIR, 'orghanize.db'));
const hostNames = HOST_NAMES.split(',').map((name) => name.trim());
const app = createApp({
  counter,
  hostNames,
  site: SITE_DIR,
  installation,
  pullRequests: live?.current ?? (() => ({ status: 'not-configured' })),
  refresh: live?.refresh,
});

const server = serve({ fetch: app.fetch, port: Number(PORT) }, ({ port }: AddressInfo) => {
  console.log(`${installation.environment} on port ${String(port)}`);
});

// Docker stops containers with SIGTERM. Without a handler it would wait and then kill them.
process.once('SIGTERM', () => {
  server.close(() => {
    counter.close();
    process.exit(); // does not wait for an answer from GitHub
  });
  // Connections that were lost in the middle of a request would keep the server running.
  setTimeout(() => {
    if ('closeAllConnections' in server) server.closeAllConnections();
  }, 1000).unref();
});
