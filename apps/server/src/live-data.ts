import type { InstallationData, Snapshot } from '@orghanize/core';

/** The pull requests of a server. Kept in memory only, as every start loads them again. */
export function createLiveData(
  environment: InstallationData['environment'],
  load: () => Promise<Snapshot>,
) {
  let snapshot: Snapshot | undefined;
  let data: InstallationData = { environment, status: 'loading' };
  let isLoading = false;

  return {
    current: () => data,
    /** Loads the pull requests, unless that is already happening. If it fails, the old ones stay. */
    refresh: async () => {
      if (isLoading) return;
      isLoading = true;
      data = { environment, status: 'loading', snapshot };
      try {
        snapshot = await load();
        data = { environment, status: 'ready', snapshot };
        console.log(`Loaded ${String(snapshot.pullRequests.length)} pull requests.`);
      } catch (error) {
        data = { environment, status: 'failed', snapshot };
        // Only the message, as the error also contains the request.
        const reason = error instanceof Error ? error.message : 'unknown error';
        console.error(`Loading the pull requests failed: ${reason}`);
      } finally {
        isLoading = false;
      }
    },
  };
}
