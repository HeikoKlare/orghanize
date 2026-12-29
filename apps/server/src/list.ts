import type { Snapshot } from '@orghanize/core';

/**
 * The pull requests that this installation shows. At first those that came with the version, then
 * those of the latest successful refresh. Kept in memory only, as every start loads them again.
 */
export function createList(collected: Snapshot, load?: () => Promise<Snapshot>) {
  const { environment } = collected;
  let current = collected;

  return {
    current: () => current,
    /** Loads the pull requests. If that fails, the previous ones stay. */
    refresh: async () => {
      if (!load) return;
      try {
        current = { ...(await load()), environment };
        console.log(`Loaded ${String(current.pullRequests.length)} pull requests.`);
      } catch (error) {
        // Only the message, as the error also contains the request.
        const reason = error instanceof Error ? error.message : 'unknown error';
        console.error(`Loading the pull requests failed: ${reason}`);
      }
    },
  };
}
