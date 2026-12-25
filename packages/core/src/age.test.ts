import { expect, test } from 'vitest';
import { formatAge, isOutdated } from './age.ts';

const since = new Date('2026-12-01T12:00:00Z');
const minutes = (count: number) => new Date(since.getTime() + count * 60_000);

test.each([
  [0, '0 hours'],
  [59, '0 hours'],
  [60, '1 hour'],
  [2 * 60, '2 hours'],
  [47 * 60, '47 hours'],
  [48 * 60 - 1, '47 hours'],
  [48 * 60, '2 days'],
  [49 * 60, '2 days'],
  [72 * 60 - 1, '2 days'],
  [72 * 60, '3 days'],
  [400 * 24 * 60, '400 days'],
])('after %i minutes the age is "%s"', (count, age) => {
  expect(formatAge(since, minutes(count))).toBe(age);
});

test('a clock that is behind does not lead to a negative age', () => {
  expect(formatAge(since, minutes(-90))).toBe('0 hours');
});

test.each([
  [0, false],
  [24 * 60, false],
  [24 * 60 + 1, true],
  [72 * 60, true],
  [-90, false],
])('data collected %i minutes ago is outdated: %s', (count, outdated) => {
  expect(isOutdated(since, minutes(count))).toBe(outdated);
});
