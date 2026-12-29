import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { serve } from '@hono/node-server';
import type { Installation } from '@orghanize/core';
import { createApp } from './app.ts';
import { openCounter } from './counter.ts';
import { loadFromGithub, readSnapshot } from './snapshot.ts';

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
if (ENVIRONMENT !== 'staging' && ENVIRONMENT !== 'production') {
  throw new Error('Set ENVIRONMENT to staging or production.');
}
const installation: Installation = { environment: ENVIRONMENT };
const user = GITHUB_USER.trim();
const token = GITHUB_TOKEN.trim();
// Does not stop the server, as the rest of the app works without it.
if (token && !user) {
  console.error('The pull requests are not loaded, as GITHUB_USER is missing.');
}

let snapshot = readSnapshot(path.join(SITE_DIR, 'pull-requests.json'));
const counter = openCounter(path.join(DATA_DIR, 'orghanize.db'));
const hostNames = HOST_NAMES.split(',').map((name) => name.trim());
const app = createApp({
  counter,
  hostNames,
  site: SITE_DIR,
  installation,
  snapshot: () => snapshot,
});

const server = serve({ fetch: app.fetch, port: Number(PORT) }, ({ port }: AddressInfo) => {
  console.log(`${installation.environment} on port ${String(port)}`);
});

// The app can be used meanwhile, with the data that came with the version. If loading fails, that
// data stays.
if (token && user) {
  loadFromGithub(user, token, GITHUB_API_URL).then(
    (loaded) => {
      snapshot = loaded;
      console.log(`Loaded ${String(loaded.pullRequests.length)} pull requests.`);
    },
    (error: unknown) => {
      // Only the message, as the error also contains the request.
      const reason = error instanceof Error ? error.message : 'unknown error';
      console.error(`Loading the pull requests failed: ${reason}`);
    },
  );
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
