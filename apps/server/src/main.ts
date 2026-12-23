import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { createApp } from './app.ts';
import { openCounter } from './counter.ts';

const { DATA_DIR = '.', PORT = '8080', ENVIRONMENT = 'local', VERSION = 'unknown' } = process.env;

const counter = openCounter(path.join(DATA_DIR, 'orghanize.db'));
const app = createApp({ counter, environment: ENVIRONMENT, version: VERSION });

app.listen(Number(PORT), () => {
  console.log(`${ENVIRONMENT} ${VERSION} on port ${String((app.address() as AddressInfo).port)}`);
});

// Docker stops containers with SIGTERM. Without a handler it would wait and then kill them.
process.once('SIGTERM', () => {
  app.close(() => {
    counter.close();
  });
  // Connections that were lost in the middle of a request would keep the server running.
  setTimeout(() => {
    app.closeAllConnections();
  }, 1000).unref();
});
