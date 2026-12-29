import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { serve } from '@hono/node-server';
import type { InstallationData } from '@orghanize/core';
import { fetchSnapshot } from '@orghanize/github';
import { createApp } from './app.ts';
import { openCounter } from './counter.ts';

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

// Kept in memory only, as every start loads it again.
let data: InstallationData = { environment, status: token && user ? 'loading' : 'not-configured' };
const counter = openCounter(path.join(DATA_DIR, 'orghanize.db'));
const hostNames = HOST_NAMES.split(',').map((name) => name.trim());
const app = createApp({ counter, hostNames, site: SITE_DIR, data: () => data });

const server = serve({ fetch: app.fetch, port: Number(PORT) }, ({ port }: AddressInfo) => {
  console.log(`${environment} on port ${String(port)}`);
});

if (token && user) {
  fetchSnapshot(user, token, GITHUB_API_URL).then(
    (snapshot) => {
      data = { environment, status: 'ready', snapshot };
      console.log(`Loaded ${String(snapshot.pullRequests.length)} pull requests.`);
    },
    (error: unknown) => {
      data = { environment, status: 'failed' };
      // Only the message, as the error also contains the request.
      const reason = error instanceof Error ? error.message : 'unknown error';
      console.error(`Loading the pull requests failed: ${reason}`);
    },
  );
} else {
  console.error('The pull requests are not loaded, as GITHUB_USER or GITHUB_TOKEN is missing.');
}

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
