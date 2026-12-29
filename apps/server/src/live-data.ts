import type { PageData, Snapshot } from '@orghanize/core';

/** The pull requests of a server. Kept in memory only, as every start loads them again. */
export function createLiveData(
  environment: NonNullable<PageData['environment']>,
  load: () => Promise<Snapshot>,
) {
  let snapshot: Snapshot | undefined;
  let status: 'loading' | 'failed' | undefined;

  return {
    current: (): PageData =>
      snapshot
        ? { ...snapshot, environment, status }
        : { environment, status: status ?? 'loading' },
    /** Loads the pull requests, unless that is already happening. If it fails, the old ones stay. */
    refresh: async () => {
      if (status === 'loading') return;
      status = 'loading';
      try {
        snapshot = await load();
        status = undefined;
        console.log(`Loaded ${String(snapshot.pullRequests.length)} pull requests.`);
      } catch (error) {
        status = 'failed';
        // Only the message, as the error also contains the request.
        const reason = error instanceof Error ? error.message : 'unknown error';
        console.error(`Loading the pull requests failed: ${reason}`);
      }
    },
  };
}
