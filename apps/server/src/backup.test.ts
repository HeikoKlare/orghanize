import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { backUp } from './backup.ts';
import { openCounter } from './counter.ts';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'orghanize-'));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

/** The value that a backup holds. */
function valueIn(file: string) {
  const counter = openCounter(path.join(folder, 'backup', file));
  const value = counter.value();
  counter.close();
  return value;
}

test('keeps one copy per weekday while the server is running', async () => {
  const counter = openCounter(path.join(folder, 'orghanize.db'));
  counter.increment();
  await backUp(folder, new Date(2026, 11, 21)); // a Monday
  counter.increment();
  await backUp(folder, new Date(2026, 11, 22));
  expect([valueIn('1.db'), valueIn('2.db')]).toEqual([1, 2]);

  counter.increment();
  await backUp(folder, new Date(2026, 11, 28)); // the next Monday
  expect([valueIn('1.db'), valueIn('2.db')]).toEqual([3, 2]);
  counter.close();
});

test('fails instead of backing up an empty file if there is no data', async () => {
  await expect(backUp(folder, new Date())).rejects.toThrow('unable to open database file');
});
