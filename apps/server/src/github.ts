import type { Snapshot } from '@orghanize/core';
import { fetchSnapshot } from '@orghanize/github';

/** Returns how to load the pull requests of the user, with errors that never contain the token. */
export function configureGithub(
  user: string,
  token: string,
  apiUrl?: string,
): () => Promise<Snapshot> {
  return async () => {
    try {
      return await fetchSnapshot(user, token, apiUrl);
    } catch (error) {
      // It gets logged, and may be the answer of a proxy that repeats the request.
      if (error instanceof Error) error.message = error.message.replaceAll(token, '***');
      throw error;
    }
  };
}
