import { isBuiltin } from 'node:module';
import path from 'node:path';
import js from '@eslint/js';
// @ts-expect-error The plugin ships no types.
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Package boundaries from docs/architecture.md: which workspaces each one may import.
// A workspace that is missing here may import none and may not be imported.
/** @type {Record<string, string[]>} */
const allowedImports = {
  'packages/core': [],
  'packages/github': ['packages/core'],
  'apps/collector': ['packages/core', 'packages/github'],
  'apps/server': ['packages/core', 'packages/github'],
  'apps/web': ['packages/core'],
};

/** @param {string} file path relative to the repository root */
const workspaceOf = (file) => /^(?:packages|apps)\/[^/]+/.exec(file.replaceAll('\\', '/'))?.[0];

/** @type {import('eslint').Rule.RuleModule} */
const boundaries = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      workspace: '{{from}} must not import {{to}} (docs/architecture.md).',
      pure: 'packages/core must stay free of I/O and React, so it must not import {{to}}.',
      dynamic: 'Import a literal path, so that package boundaries can be checked.',
    },
  },
  create(context) {
    const from = workspaceOf(path.relative(context.cwd, context.filename));
    if (!from) return {};

    /** @param {string} specifier */
    const targetOf = (specifier) => {
      if (/^\.{0,2}\//.test(specifier) || specifier === '..') {
        const file = path.resolve(path.dirname(context.filename), specifier);
        return workspaceOf(path.relative(context.cwd, file));
      }
      const name = /^@orghanize\/([^/]+)/.exec(specifier)?.[1];
      if (!name) return undefined;
      return Object.keys(allowedImports).find((w) => w.endsWith(`/${name}`)) ?? specifier;
    };

    /** @param {any} source the node that holds the imported path */
    const check = (source) => {
      if (!source) return;
      if (typeof source.value !== 'string') {
        context.report({ node: source, messageId: 'dynamic' });
        return;
      }
      const to = targetOf(source.value);
      if (to && to !== from && !allowedImports[from]?.includes(to)) {
        context.report({ node: source, messageId: 'workspace', data: { from, to } });
      }
      if (from === 'packages/core' && (isBuiltin(source.value) || /^react/.test(source.value))) {
        context.report({ node: source, messageId: 'pure', data: { to: source.value } });
      }
    };

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      /** @param {any} node */
      TSImportType: (node) => check(node.source),
    };
  },
};

export default defineConfig(
  globalIgnores(['**/dist/', '**/coverage/', 'playwright-report/', 'test-results/']),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  { languageOptions: { parserOptions: { projectService: true } } },
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    plugins: { orghanize: { rules: { boundaries } } },
    rules: { 'orghanize/boundaries': 'error' },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [jsxA11y.flatConfigs.strict, reactHooks.configs.flat.recommended],
  },
  {
    files: ['eslint.config.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
);
