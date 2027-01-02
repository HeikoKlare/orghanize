import { execFileSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { testSnapshot } from '../../e2e/snapshot.ts';

// Pages cannot set HTTP headers, so the policy is part of the page.
const contentSecurityPolicy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "connect-src 'self'",
  'img-src data:',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const addContentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  // The development server needs inline scripts.
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy },
      injectTo: 'head-prepend',
    },
  ],
};

/** Answers with invented pull requests instead of the collected file, see `npm run demo`. */
const serveDemoData: Plugin = {
  name: 'demo-data',
  apply: (_, { command, mode }) => command === 'serve' && mode === 'demo',
  configureServer: ({ middlewares }) => {
    middlewares.use('/pull-requests.json', (_, response) => {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify({ status: 'ready', snapshot: testSnapshot }));
    });
  },
};

/** The commit that is checked out. For the preview of a PR, that is its merge with main. */
const version = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' });

export default defineConfig({
  define: { 'import.meta.env.APP_VERSION': JSON.stringify(version.trim()) },
  // Relative paths, so that the same build works in production and in every preview folder.
  base: './',
  plugins: [react(), addContentSecurityPolicy, serveDemoData],
});
