import { expect, test } from 'vitest';
import { inDefaultOrder, openAgeOf, readyAgeOf } from './pull-request-order.ts';

const day = (day: number) => `2026-03-${String(day).padStart(2, '0')}T12:00:00Z`;
const pullRequest = (name: string, created: number, ready: number | null) => ({
  name,
  createdAt: day(created),
  readySince: ready === null ? null : day(ready),
});
const namesInOrder = (pullRequests: ReturnType<typeof pullRequest>[]) =>
  inDefaultOrder(pullRequests).map(({ name }) => name);

test('a pull request that was opened earlier has been open for longer', () => {
  const older = pullRequest('older', 1, 9);
  const newer = pullRequest('newer', 2, 3);
  expect(openAgeOf(older)).toBeGreaterThan(openAgeOf(newer));
});

test('the time since a pull request is ready counts, not since it was opened', () => {
  const longReady = pullRequest('long ready', 2, 3);
  const justReady = pullRequest('just ready', 1, 9);
  expect(readyAgeOf(longReady)).toBeGreaterThan(readyAgeOf(justReady));
});

test('those ready for the shortest time come first', () => {
  expect(
    namesInOrder([
      pullRequest('middle', 3, 5),
      pullRequest('longest', 4, 4),
      pullRequest('shortest', 1, 9),
    ]),
  ).toEqual(['shortest', 'middle', 'longest']);
});

test('drafts come before all others, the newest first', () => {
  expect(
    namesInOrder([
      pullRequest('ready', 1, 9),
      pullRequest('old draft', 2, null),
      pullRequest('new draft', 8, null),
    ]),
  ).toEqual(['new draft', 'old draft', 'ready']);
});

test('even a very old draft comes before what has just become ready', () => {
  const oldDraft = { createdAt: '2008-04-10T12:00:00Z', readySince: null };
  const justReady = { createdAt: '2100-01-01T12:00:00Z', readySince: '2100-01-01T12:00:00Z' };
  expect(inDefaultOrder([justReady, oldDraft])).toEqual([oldDraft, justReady]);
});

test('those ready since the same time stay in the given order, which is not changed', () => {
  const given = [pullRequest('b', 1, 5), pullRequest('a', 2, 5), pullRequest('first', 3, 6)];
  expect(namesInOrder(given)).toEqual(['first', 'b', 'a']);
  expect(given.map(({ name }) => name)).toEqual(['b', 'a', 'first']);
});
