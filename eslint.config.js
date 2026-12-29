import path from 'node:path';
import js from '@eslint/js';
// @ts-expect-error The plugin ships no types.
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Package boundaries from docs/architecture.md: which workspaces each one may import.
// A workspace that is missing here may import none and may not be imported.
// Not checked: Vite's import.meta.glob() and new URL(..., import.meta.url).
/** @type {Record<string, string[]>} */
const allowedImports = {
  'packages/core': [],
  'packages/github': ['packages/core'],
  'apps/collector': ['packages/core', 'packages/github'],
  'apps/server': ['packages/core', 'packages/github'],
  'apps/web': ['packages/core'],
};

// packages/core has no I/O and no React, so other dependencies need a decision.
const coreDependencies = ['zod'];
const coreTestDependencies = ['vitest'];

const settings = 'Read environment variables only in entry points (docs/architecture.md).';

/** @param {string} file absolute path */
const workspaceOf = (file) => {
  const relative = path.relative(import.meta.dirname, file).replaceAll('\\', '/');
  return /^(?:packages|apps)\/[^/]+/.exec(relative)?.[0];
};

/** @type {import('eslint').Rule.RuleModule} */
const boundaries = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      workspace: '{{from}} must not import {{to}} (docs/architecture.md).',
      pure: 'packages/core has no I/O and no React, so it must not import {{to}} (docs/architecture.md).',
      dynamic: 'Import a literal path, so that package boundaries can be checked.',
    },
  },
  create(context) {
    const from = workspaceOf(context.filename);
    if (!from) return {};

    const external = /\.test\.tsx?$/.test(context.filename)
      ? [...coreDependencies, ...coreTestDependencies]
      : coreDependencies;

    /** @param {string} specifier */
    const isPath = (specifier) => /^\.{0,2}\//.test(specifier) || /^\.\.?$/.test(specifier);

    /** @param {string} specifier */
    const targetOf = (specifier) => {
      if (isPath(specifier)) {
        return workspaceOf(path.resolve(path.dirname(context.filename), specifier));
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
      if (
        from === 'packages/core' &&
        !to &&
        !isPath(source.value) &&
        !external.includes(source.value)
      ) {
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
  globalIgnores([
    '**/dist/',
    '**/coverage/',
    'playwright-report/',
    'test-results/',
    '.stryker-tmp/',
  ]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  { languageOptions: { parserOptions: { projectService: true } } },
  {
    linterOptions: { noInlineConfig: true },
    plugins: { orghanize: { rules: { boundaries } } },
    // Names every extension, as ESLint skips .jsx by default.
    files: ['**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}'],
    rules: { 'orghanize/boundaries': 'error' },
  },
  {
    files: ['packages/core/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...['fetch', 'XMLHttpRequest', 'WebSocket', 'localStorage', 'sessionStorage', 'process'],
      ],
    },
  },
  {
    // Everything else gets the values that it needs, so that its dependencies are visible.
    files: ['{apps,packages}/*/src/**'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'process', property: 'env', message: settings },
      ],
      '@typescript-eslint/no-restricted-types': [
        'error',
        { types: { 'NodeJS.ProcessEnv': { message: settings } } },
      ],
    },
  },
  {
    files: ['apps/*/src/main.ts', 'apps/server/src/backup.ts'],
    rules: { 'no-restricted-properties': 'off' },
  },
  {
    files: ['apps/web/**/*.{ts,tsx,jsx}'],
    extends: [jsxA11y.flatConfigs.strict, reactHooks.configs.flat.recommended],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@primer/react/*'],
              message: 'Use the stable components from @primer/react.',
            },
          ],
        },
      ],
    },
  },
  {
    // Text from GitHub is untrusted, so nothing may bypass React's escaping.
    rules: {
      'no-restricted-syntax': [
        'error',
        ...[
          "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          "Property[key.name='dangerouslySetInnerHTML']",
          "Property[key.value='dangerouslySetInnerHTML']",
          'AssignmentExpression > MemberExpression.left[property.name=/^(innerHTML|outerHTML|srcdoc)$/]',
          'AssignmentExpression > MemberExpression.left[property.value=/^(innerHTML|outerHTML|srcdoc)$/]',
          'CallExpression[callee.property.name=/^(insertAdjacentHTML|setHTMLUnsafe|parseHTMLUnsafe|createContextualFragment)$/]',
          'CallExpression[callee.property.value=/^(insertAdjacentHTML|setHTMLUnsafe|parseHTMLUnsafe|createContextualFragment)$/]',
          "CallExpression[callee.object.name='document'][callee.property.name=/^write(ln)?$/]",
          "CallExpression[callee.object.name='document'][callee.property.value=/^write(ln)?$/]",
          "JSXAttribute[name.name='srcDoc']",
        ].map((selector) => ({
          selector,
          message: 'Raw HTML is forbidden (docs/architecture.md).',
        })),
      ],
    },
  },
  {
    files: ['eslint.config.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
);
