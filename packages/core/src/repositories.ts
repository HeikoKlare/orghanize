import type { PullRequest } from './snapshot.ts';

interface RepositoryCount {
  /** `owner/name` */
  repository: string;
  pullRequests: number;
}

/** Every repository with at least one pull request, from A to Z. */
export function countPullRequestsByRepository(
  pullRequests: readonly Pick<PullRequest, 'repository'>[],
): RepositoryCount[] {
  const counts = new Map<string, number>();
  for (const { repository } of pullRequests) {
    counts.set(repository, (counts.get(repository) ?? 0) + 1);
  }
  return [...counts]
    .map(([repository, count]) => ({ repository, pullRequests: count }))
    .sort((a, b) => a.repository.localeCompare(b.repository, 'en'));
}
