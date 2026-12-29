import type { Snapshot } from '@orghanize/core';
import { fetchSnapshot } from '@orghanize/github';

/**
 * Returns how to load the pull requests of the user in GITHUB_USER, or nothing without
 * GITHUB_TOKEN. A mistake in these settings must not stop the rest of the app.
 */
export function configureGithub(
  environment: NodeJS.ProcessEnv,
): (() => Promise<Snapshot>) | undefined {
  const token = environment['GITHUB_TOKEN']?.trim();
  const user = environment['GITHUB_USER']?.trim();
  if (!token) return undefined;
  if (!user) {
    console.error('The pull requests are not loaded, as GITHUB_USER is missing.');
    return undefined;
  }

  return async () => {
    try {
      return await fetchSnapshot(user, token, environment['GITHUB_API_URL']);
    } catch (error) {
      // It gets logged, and may be the answer of a proxy that repeats the request.
      if (error instanceof Error) error.message = error.message.replaceAll(token, '***');
      throw error;
    }
  };
}
