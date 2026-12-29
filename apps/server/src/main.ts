import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { openCounter } from './counter.ts';
import { configureGithub } from './github.ts';
import { createList } from './list.ts';
import { readSnapshot } from './snapshot.ts';

const {
  DATA_DIR = '.',
  PORT = '8080',
  ENVIRONMENT,
  HOST_NAMES = '',
  SITE_DIR = path.join(import.meta.dirname, '../../web/dist'),
} = process.env;

const collected = readSnapshot(path.join(SITE_DIR, 'snapshot.json'), ENVIRONMENT);
const list = createList(collected, configureGithub(process.env));
const counter = openCounter(path.join(DATA_DIR, 'orghanize.db'));
const hostNames = HOST_NAMES.split(',').map((name) => name.trim());
const app = createApp({ counter, hostNames, site: SITE_DIR, list });

const server = serve({ fetch: app.fetch, port: Number(PORT) }, ({ port }: AddressInfo) => {
  console.log(`${String(collected.environment)} on port ${String(port)}`);
});
if (list.canRefresh) void list.refresh();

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
