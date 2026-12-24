import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['*.config.test.ts', '{apps,packages}/**/*.test.{ts,tsx}'],
    // Its files import CSS, which only Vite understands.
    server: { deps: { inline: ['@primer/react'] } },
  },
});
