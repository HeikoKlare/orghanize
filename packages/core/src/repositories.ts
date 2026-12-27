import { z } from 'zod';
import type { PullRequest } from './snapshot.ts';

interface RepositoryCount {
  /** `owner/name` */
  repository: string;
  pullRequests: number;
}

/** Every repository with at least one pull request, from A to Z. */
export function countByRepository(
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
 * What the browser stores: the deselected repositories instead of the selected ones, so that a
 * repository that appears later is selected.
 */
export const deselectedRepositoriesSchema = z.array(z.string());
