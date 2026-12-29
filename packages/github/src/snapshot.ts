import { snapshotSchema, type Snapshot } from '@orghanize/core';
import { fetchOpenPullRequests } from './pull-requests.ts';

/**
 * Collects the open pull requests of the user. The result only contains what is already public on
 * GitHub. The message of an error never contains the token.
 */
export async function fetchSnapshot(
  login: string,
  token: string,
  apiUrl?: string,
): Promise<Snapshot> {
  // Taken first, so that the data is never older than it says.
  const collectedAt = new Date().toISOString();
  try {
    const pullRequests = await fetchOpenPullRequests(login, token, apiUrl);
    return snapshotSchema.parse({ collectedAt, pullRequests });
  } catch (error) {
    // The message may be the answer of a proxy that repeats the request.
    if (error instanceof Error) error.message = error.message.replaceAll(token, '***');
    throw error;
  }
}
