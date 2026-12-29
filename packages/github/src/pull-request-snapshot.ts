import { pullRequestSnapshotSchema, type PullRequestSnapshot } from '@orghanize/core';
import { fetchOpenPullRequests } from './pull-requests.ts';

/**
 * Collects the open pull requests of the user. The result only contains what is already public on
 * GitHub. An error never contains the token.
 */
export async function fetchPullRequestSnapshot(
  login: string,
  token: string,
  apiUrl?: string,
): Promise<PullRequestSnapshot> {
  // Taken first, so that the data is never older than it says.
  const collectedAt = new Date().toISOString();
  const pullRequests = await fetchOpenPullRequests(login, token, apiUrl).catch((error: unknown) => {
    // The answer of a proxy may repeat the request, so the rest of the error is left out as well.
    const reason = error instanceof Error ? error.message : 'unknown error';
    throw new Error(reason.replaceAll(token, '***'));
  });
  return pullRequestSnapshotSchema.parse({ collectedAt, pullRequests });
}
