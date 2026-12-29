import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { fetchSnapshot } from '@orghanize/github';
import { createApp } from './app.ts';
import { openCounter } from './counter.ts';
import { createLiveData } from './live-data.ts';

const {
  DATA_DIR = '.',
  PORT = '8080',
  ENVIRONMENT,
  HOST_NAMES = '',
  SITE_DIR = path.join(import.meta.dirname, '../../web/dist'),
  GITHUB_USER = '',
  GITHUB_TOKEN = '',
  GITHUB_API_URL,
} = process.env;
// Shown on every page, so that nobody mistakes one for the other.
if (ENVIRONMENT !== 'staging' && ENVIRONMENT !== 'production') {
  throw new Error('Set ENVIRONMENT to staging or production.');
}
const environment = ENVIRONMENT;
const user = GITHUB_USER.trim();
const token = GITHUB_TOKEN.trim();

const live =
  token && user
    ? createLiveData(environment, () => fetchSnapshot(user, token, GITHUB_API_URL))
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
  data: live?.current ?? (() => ({ environment, status: 'not-configured' })),
  refresh: live?.refresh,
});

const server = serve({ fetch: app.fetch, port: Number(PORT) }, ({ port }: AddressInfo) => {
  console.log(`${environment} on port ${String(port)}`);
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
