import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { openCounter } from './counter.ts';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'orghanize-'));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

test('starts at zero in a new file', () => {
  const counter = openCounter(path.join(folder, 'new.db'));
  expect(counter.value()).toBe(0);
  counter.close();
});

test('keeps its value when the file is opened again', () => {
  const file = path.join(folder, 'kept.db');
  const before = openCounter(file);
  before.increment();
  before.increment();
  before.close();

  const after = openCounter(file);
  expect(after.value()).toBe(2);
  after.close();
});
