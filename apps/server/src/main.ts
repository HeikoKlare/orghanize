import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { openCounter } from './counter.ts';

const {
  DATA_DIR = '.',
  PORT = '8080',
  ENVIRONMENT = 'local',
  HOST_NAMES = '',
  VERSION = 'unknown',
} = process.env;

const counter = openCounter(path.join(DATA_DIR, 'orghanize.db'));
const hostNames = HOST_NAMES.split(',').map((name) => name.trim());
const app = createApp({ counter, environment: ENVIRONMENT, hostNames, version: VERSION });

const server = serve({ fetch: app.fetch, port: Number(PORT) }, ({ port }: AddressInfo) => {
  console.log(`${ENVIRONMENT} ${VERSION} on port ${String(port)}`);
});

// Docker stops containers with SIGTERM. Without a handler it would wait and then kill them.
process.once('SIGTERM', () => {
  server.close(() => {
    counter.close();
  });
  // Connections that were lost in the middle of a request would keep the server running.
  setTimeout(() => {
    if ('closeAllConnections' in server) server.closeAllConnections();
  }, 1000).unref();
});
