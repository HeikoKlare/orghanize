import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readSnapshot } from './snapshot.ts';

const collected = { collectedAt: '2026-12-24T12:00:00Z', pullRequests: [] };

let folder: string;
let file: string;
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'orghanize-'));
  file = path.join(folder, 'snapshot.json');
  writeFileSync(file, JSON.stringify(collected));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

test.each(['staging', 'production'])('adds that this is %s', (environment) => {
  expect(readSnapshot(file, environment)).toEqual({ ...collected, environment });
});

test.each([undefined, '', 'local'])('fails if the environment is %j', (environment) => {
  expect(() => readSnapshot(file, environment)).toThrow('ENVIRONMENT');
});

test('does not take the environment from the file', () => {
  writeFileSync(file, JSON.stringify({ ...collected, environment: 'production' }));
  expect(() => readSnapshot(file, undefined)).toThrow('ENVIRONMENT');
  expect(readSnapshot(file, 'staging').environment).toBe('staging');
});

test('fails if the collected data is invalid', () => {
  writeFileSync(file, JSON.stringify({ ...collected, collectedAt: 'yesterday' }));
  expect(() => readSnapshot(file, 'staging')).toThrow('collectedAt');
});
