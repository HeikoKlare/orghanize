import { expect, test } from 'vitest';
import { countPullRequestsByRepository, shortRepositoryName } from './repositories.ts';

const inRepositories = (...repositories: string[]) =>
  repositories.map((repository) => ({ repository }));

test('counts the pull requests of each repository', () => {
  expect(
    countPullRequestsByRepository(inRepositories('octo-org/a', 'octo-org/b', 'octo-org/a')),
  ).toEqual([
    { repository: 'octo-org/a', pullRequests: 2 },
    { repository: 'octo-org/b', pullRequests: 1 },
  ]);
});

test('lists the repositories from A to Z, ignoring case', () => {
  const counts = countPullRequestsByRepository(
    inRepositories('octo-org/c', 'Octo-org/B', 'octo-org/a'),
  );
  expect(counts.map(({ repository }) => repository)).toEqual([
    'octo-org/a',
    'Octo-org/B',
    'octo-org/c',
  ]);
});

test('lists nothing without pull requests', () => {
  expect(countPullRequestsByRepository([])).toEqual([]);
});

test.each([
  ['octo-org/tools', 'tools'],
  ['octo-org/tools.github', 'tools.github'],
  ['octo-org/.github', 'octo-org/.github'],
  ['octo-org/.github-private', 'octo-org/.github-private'],
])('shortens %s to %s', (repository, short) => {
  expect(shortRepositoryName(repository)).toBe(short);
});
