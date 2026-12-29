import { isIP } from 'node:net';
import { Hono } from 'hono';
import type { Counter } from './counter.ts';

interface Options {
  counter: Counter;
  /** Which installation this is, for example staging. */
  environment: string;
  /** Names under which the app can be opened. IP addresses always work. */
  hostNames: string[];
  version: string;
}

/** Without the port, and written in the same way as every other name. */
const nameIn = (host: string) => URL.parse(`http://${host}`)?.hostname;

const isAddress = (name: string) => isIP(name.replace(/^\[|\]$/g, '')) !== 0;

export function createApp({ counter, environment, hostNames, version }: Options) {
  const allowedNames = new Set(hostNames.map((name) => nameIn(name.replace(/^https?:\/\//, ''))));
  const page = () => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width">
    <title>orGHanize ${environment}</title>
    <style>
      :root { color-scheme: light dark; font: 1.25rem system-ui; }
      body { margin: 2rem; }
      button { font: inherit; padding: 0.5rem 1rem; }
    </style>
  </head>
  <body>
    <main>
      <h1>orGHanize ${environment}</h1>
      <p>Version: ${version}</p>
      <p>Counter: <output>${String(counter.value())}</output></p>
      <form method="post" action="/count"><button>Count</button></form>
    </main>
  </body>
</html>
`;

  const app = new Hono();

  app.use(async (c, next) => {
    c.header('Cache-Control', 'no-store');
    c.header(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    );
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

  app.get('/', (c) => c.html(page()));
  app.post('/count', (c) => {
    counter.increment();
    return c.redirect('/', 303);
  });
  return app;
}
