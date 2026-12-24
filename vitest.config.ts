import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['*.config.test.ts', '{apps,packages}/*/src/**/*.test.{ts,tsx}'],
          // Its files import CSS, which only Vite understands.
          server: { deps: { inline: ['@primer/react'] } },
        },
      },
      {
        // Starts real containers, so it needs Docker.
        test: {
          name: 'container',
          include: ['apps/*/container/*.test.ts'],
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
