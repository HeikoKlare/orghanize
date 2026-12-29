import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { expect, test } from 'vitest';

// Runs the real configuration. Only type-aware rules are off, because they need files
// that exist on disk.
const eslint = new ESLint({
  overrideConfig: [
    {
      ...tseslint.configs.disableTypeChecked,
      languageOptions: { parserOptions: { projectService: false } },
    },
  ],
});

async function violations(filePath: string, code: string, rule: string) {
  const [result] = await eslint.lintText(code, { filePath });
  if (!result || result.fatalErrorCount > 0) throw new Error(JSON.stringify(result?.messages));
  return result.messages.filter((message) => message.ruleId === rule).length;
}

const boundary = 'orghanize/boundaries';

test.each([
  ['web importing github', 'apps/web/src/a.ts', "import '@orghanize/github';"],
  ['web importing a github subpath', 'apps/web/src/a.ts', "import '@orghanize/github/x';"],
  ['web importing github by path', 'apps/web/src/a.ts', "import '../../../packages/github/src';"],
  ['web importing github dynamically', 'apps/web/src/a.ts', "await import('@orghanize/github');"],
  ['web importing github types', 'apps/web/src/a.ts', "type T = import('@orghanize/github').T;"],
  ['web re-exporting github', 'apps/web/src/a.ts', "export * from '@orghanize/github';"],
  ['web re-exporting a github name', 'apps/web/src/a.ts', "export { a } from '@orghanize/github';"],
  ['web importing the collector', 'apps/web/src/a.ts', "import '@orghanize/collector';"],
  ['web importing a computed path', 'apps/web/src/a.ts', "await import('@orghanize/' + 'github');"],
  ['web importing an unknown workspace', 'apps/web/src/a.ts', "import '@orghanize/new';"],
  ['core importing github', 'packages/core/src/a.ts', "import '@orghanize/github';"],
  ['core importing github by path', 'packages/core/src/a.ts', "import '../../github/src';"],
  ['core importing web', 'packages/core/src/a.ts', "import '@orghanize/web';"],
  ['core importing React', 'packages/core/src/a.ts', "import 'react';"],
  ['core importing file access', 'packages/core/src/a.ts', "import 'node:fs';"],
  ['core importing a React library', 'packages/core/src/a.ts', "import '@primer/react';"],
  ['core importing a GitHub client', 'packages/core/src/a.ts', "import 'octokit';"],
  ['core importing a test tool', 'packages/core/src/a.ts', "import 'vitest';"],
  ['a .jsx file importing github', 'apps/web/src/a.jsx', "import '@orghanize/github';"],
  ['github importing an app', 'packages/github/src/a.ts', "import '@orghanize/collector';"],
  ['an unknown workspace importing core', 'packages/new/src/a.ts', "import '@orghanize/core';"],
])('rejects %s', async (_, file, code) => {
  expect(await violations(file, code, boundary)).toBe(1);
});

test.each([
  ['web importing core', 'apps/web/src/a.ts', "import '@orghanize/core';"],
  ['web importing React', 'apps/web/src/a.ts', "import 'react';"],
  ['web importing its own folder named github', 'apps/web/src/x/a.ts', "import '../github/b';"],
  ['core importing its own file', 'packages/core/src/a.ts', "import './b';"],
  ['core importing Zod', 'packages/core/src/a.ts', "import 'zod';"],
  ['a core test importing Vitest', 'packages/core/src/a.test.ts', "import 'vitest';"],
  ['github importing core', 'packages/github/src/a.ts', "import '@orghanize/core';"],
  ['the collector importing github', 'apps/collector/src/a.ts', "import '@orghanize/github';"],
])('allows %s', async (_, file, code) => {
  expect(await violations(file, code, boundary)).toBe(0);
});

test.each(['apps/server/src/app.ts', 'packages/github/src/a.ts', 'apps/web/src/a.ts'])(
  'only entry points read environment variables, not %s',
  async (file) => {
    const read = 'const a = process.env.A;';
    expect(await violations(file, read, 'no-restricted-properties')).toBe(1);
    const destructure = 'const { A } = process.env;';
    expect(await violations(file, destructure, 'no-restricted-properties')).toBe(1);
    const passedOn = 'function f(environment: NodeJS.ProcessEnv) { return environment; }';
    expect(await violations(file, passedOn, '@typescript-eslint/no-restricted-types')).toBe(1);
  },
);

test.each(['apps/server/src/main.ts', 'apps/server/src/backup.ts', 'apps/collector/src/main.ts'])(
  'the entry point %s reads environment variables',
  async (file) => {
    const read = 'const a = process.env.A;';
    expect(await violations(file, read, 'no-restricted-properties')).toBe(0);
  },
);

test('core cannot access the network', async () => {
  const file = 'packages/core/src/a.ts';
  expect(await violations(file, "await fetch('/a');", 'no-restricted-globals')).toBe(1);
});

test.each([
  'export const a = <p dangerouslySetInnerHTML={{ __html: title }} />;',
  'export const a = <p {...{ dangerouslySetInnerHTML: { __html: title } }} />;',
  "createElement('p', { 'dangerouslySetInnerHTML': { __html: title } });",
  'export const a = <iframe title="a" srcDoc={title} />;',
  'element.innerHTML = title;',
  'element.outerHTML += title;',
  "element.insertAdjacentHTML('beforeend', title);",
  'document.write(title);',
  "element['innerHTML'] = title;",
  "document['write'](title);",
  "element['insertAdjacentHTML']('beforeend', title);",
  '// eslint-disable-next-line no-restricted-syntax\nelement.innerHTML = title;',
])('rejects raw HTML: %s', async (code) => {
  expect(await violations('apps/web/src/a.tsx', code, 'no-restricted-syntax')).toBe(1);
});

test('allows escaped text', async () => {
  const code = 'export const a = <p>{title}</p>;\nelement.textContent = title;';
  expect(await violations('apps/web/src/a.tsx', code, 'no-restricted-syntax')).toBe(0);
});

test('accessibility rules are active in the web app', async () => {
  const code = 'export const a = <img src="a.png" />;';
  expect(await violations('apps/web/src/a.tsx', code, 'jsx-a11y/alt-text')).toBe(1);
});

test('only stable Primer components are allowed', async () => {
  const rule = 'no-restricted-imports';
  const code = (path: string) => `import { Banner } from '${path}';`;
  expect(await violations('apps/web/src/a.tsx', code('@primer/react/experimental'), rule)).toBe(1);
  expect(await violations('apps/web/src/a.tsx', code('@primer/react/deprecated'), rule)).toBe(1);
  expect(await violations('apps/web/src/a.tsx', code('@primer/react'), rule)).toBe(0);
});
