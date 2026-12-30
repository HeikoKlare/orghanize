import { expect, test } from 'vitest';
import { ageOf, readyAgeOf } from './age-order.ts';

const ready = (createdAt: string, readySince: string) => ({ createdAt, readySince });
const draft = (createdAt: string) => ({ createdAt, readySince: null });

test('an earlier date has a greater age', () => {
  expect(ageOf('2026-03-01T12:00:00Z')).toBeGreaterThan(ageOf('2026-03-01T12:00:01Z'));
});

test('the time since a pull request is ready counts, not since it was opened', () => {
  const longReady = ready('2026-03-02T12:00:00Z', '2026-03-03T12:00:00Z');
  const justReady = ready('2026-03-01T12:00:00Z', '2026-03-09T12:00:00Z');
  expect(readyAgeOf(longReady)).toBeGreaterThan(readyAgeOf(justReady));
});

test('a newer draft counts as ready for a shorter time than an older one', () => {
  expect(readyAgeOf(draft('2026-03-08T12:00:00Z'))).toBeLessThan(
    readyAgeOf(draft('2026-03-02T12:00:00Z')),
  );
});

test('even a very old draft counts as ready for a shorter time than what is just ready', () => {
  const justReady = ready('2100-01-01T12:00:00Z', '2100-01-01T12:00:00Z');
  expect(readyAgeOf(draft('2008-04-10T12:00:00Z'))).toBeLessThan(readyAgeOf(justReady));
});
