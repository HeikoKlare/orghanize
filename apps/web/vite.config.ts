import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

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

export default defineConfig({
  // Relative paths, so that the same build works in production and in every preview folder.
  base: './',
  plugins: [react(), addContentSecurityPolicy],
});
