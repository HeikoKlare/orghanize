// Injects bugs into the packages and counts how many of them the unit tests notice.
export default {
  mutate: ['packages/*/src/**/*.ts', '!**/*.test.ts', '!**/*.examples.ts', '!**/index.ts'],
  testRunner: 'vitest',
  vitest: { configFile: 'packages/vitest.config.ts' },
  coverageAnalysis: 'perTest',
  // In a copy, the links between the workspaces in node_modules would lead to the unchanged files.
  inPlace: true,
  reporters: ['clear-text'],
  clearTextReporter: { logTests: false, reportTests: false },
  thresholds: { high: 95, low: 90, break: 90 },
};
