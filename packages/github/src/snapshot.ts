import { snapshotSchema, type Snapshot } from '@orghanize/core';
import { fetchOpenPullRequests } from './pull-requests.ts';

/** Collects what the web app shows. It only contains what is already public on GitHub. */
export async function fetchSnapshot(
  login: string,
  token: string,
  apiUrl?: string,
): Promise<Snapshot> {
  // Taken first, so that the data is never older than the page says.
  const collectedAt = new Date().toISOString();
  const pullRequests = await fetchOpenPullRequests(login, token, apiUrl);
  return snapshotSchema.parse({ collectedAt, pullRequests });
}
