import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['*.config.test.ts', '{apps,packages}/*/src/**/*.test.{ts,tsx}'],
  },
});
