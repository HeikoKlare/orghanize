import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';

const read = (file: string) => readFileSync(path.join(import.meta.dirname, file), 'utf8');

test('the image uses the Node version of the project', () => {
  const image = /^FROM node:(\d+)/m.exec(read('../Dockerfile'))?.[1];
  const project = read('../../../.nvmrc').trim();
  expect(image, 'Change .nvmrc and apps/server/Dockerfile together').toBe(project);
});
