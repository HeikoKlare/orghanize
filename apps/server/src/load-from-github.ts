import type { Snapshot } from '@orghanize/core';
import { fetchSnapshot } from '@orghanize/github';

/** Loads the current data. The message of an error never contains the token. */
export async function loadFromGithub(
  user: string,
  token: string,
  apiUrl?: string,
): Promise<Snapshot> {
  try {
    return await fetchSnapshot(user, token, apiUrl);
  } catch (error) {
    // The message may be the answer of a proxy that repeats the request.
    if (error instanceof Error) error.message = error.message.replaceAll(token, '***');
    throw error;
  }
}
