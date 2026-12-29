import type { PullRequest } from './pull-request-snapshot.ts';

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

/**
 * The name without its owner. Names that start with a dot keep it, as many owners have a
 * repository with the same one, such as `.github`.
 */
export function shortRepositoryName(repository: string): string {
  const name = repository.slice(repository.indexOf('/') + 1);
  return name.startsWith('.') ? repository : name;
}
