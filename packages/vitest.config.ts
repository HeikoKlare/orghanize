import { defineConfig } from 'vitest/config';

// Only for the mutation tests, see stryker.config.js: without the tests of the apps they are
// faster, and the score shows what the packages' own tests notice.
export default defineConfig({
  test: { include: ['packages/*/src/**/*.test.ts'] },
});
