// Injects bugs into the packages and counts how many of them the unit tests notice.
export default {
  mutate: ['packages/*/src/**/*.ts', '!**/*.test.ts', '!**/*.examples.ts', '!**/index.ts'],
  testRunner: 'vitest',
  vitest: { configFile: 'packages/vitest.config.ts' },
  coverageAnalysis: 'perTest',
  // Runs in a copy. Its node_modules lead to the original packages, so a bug injected into core
  // counts as noticed only if the tests of core notice it, not those of github.
  inPlace: false,
  reporters: ['clear-text'],
  clearTextReporter: { logTests: false, reportTests: false },
  thresholds: { high: 95, low: 90, break: 90 },
};
