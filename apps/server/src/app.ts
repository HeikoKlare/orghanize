import { createServer } from 'node:http';
import type { Counter } from './counter.ts';

interface Options {
  counter: Counter;
  /** Which installation this is, for example staging. */
  environment: string;
  version: string;
}

const headers = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
};

export function createApp({ counter, environment, version }: Options) {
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

  return createServer((request, response) => {
    if (request.method === 'GET' && request.url === '/') {
      response.writeHead(200, { ...headers, 'Content-Type': 'text/html' }).end(page());
    } else if (request.method === 'POST' && request.url === '/count') {
      counter.increment();
      response.writeHead(303, { ...headers, Location: '/' }).end();
    } else {
      response.writeHead(404, headers).end();
    }
  });
}
