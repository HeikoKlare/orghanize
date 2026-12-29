import { isIP } from 'node:net';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import type { Counter } from './counter.ts';
import type { LiveSnapshot } from './live-snapshot.ts';

interface Options {
  counter: Counter;
  /** Names under which the app can be opened. IP addresses always work. */
  hostNames: string[];
  /** The folder with the built web app. */
  site: string;
  snapshot: LiveSnapshot;
}

/** Without the port, and written in the same way as every other name. */
const nameIn = (host: string) => URL.parse(`http://${host}`)?.hostname;

const isAddress = (name: string) => isIP(name.replace(/^\[|\]$/g, '')) !== 0;

export function createApp({ counter, hostNames, site, snapshot }: Options) {
  const allowedNames = new Set(hostNames.map((name) => nameIn(name.replace(/^https?:\/\//, ''))));
  const app = new Hono();

  app.use(async (c, next) => {
    c.header('Cache-Control', 'no-store');
    c.header('Content-Security-Policy', "frame-ancestors 'none'"); // the rest is in the page
    c.header('X-Content-Type-Options', 'nosniff');

    // A foreign website can let its own name point to this server, and then read and change
    // everything. It cannot do that with an IP address, so these need no configuration.
    const host = c.req.header('host') ?? '';
    const name = nameIn(host);
    if (!name || !(isAddress(name) || allowedNames.has(name))) {
      return c.text(
        'This host name is not listed in HOST_NAMES, see deploy/server/README.md.',
        403,
      );
    }

    // Browsers say which website sends a change. Compared with the port, as staging and
    // production may only differ in that.
    const isChange = !['GET', 'HEAD'].includes(c.req.method);
    const origin = c.req.header('origin') ?? '';
    if (isChange && origin.replace(/^https?:\/\//, '') !== host) {
      return c.text('Only the app itself may change data.', 403);
    }

    return next();
  });

  // Only for testing the storage, until there are reminders.
  app.get('/count', (c) => c.text(String(counter.value())));
  app.post('/count', (c) => {
    counter.increment();
    return c.text(String(counter.value()));
  });

  app.get('/snapshot.json', (c) => c.json(snapshot.current()));
  if (snapshot.canRefresh) {
    app.post('/refresh', async (c) =>
      (await snapshot.refresh())
        ? c.json(snapshot.current())
        : // The reason is only in the log of the server.
          c.text('The pull requests could not be loaded from GitHub.', 502),
    );
  }
  // The name of a file in this folder changes with its content.
  app.use(
    '/assets/*',
    serveStatic({
      root: site,
      onFound: (_, c) => {
        c.header('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );
  app.use(serveStatic({ root: site }));
  return app;
}
