import type { Snapshot } from '@orghanize/core';

/**
 * The pull requests that this installation shows. At first those that came with the version, then
 * those of the latest successful refresh. Kept in memory only, as every start loads them again.
 * Without `load`, they cannot be refreshed.
 */
export function createList(collected: Snapshot, load?: () => Promise<Snapshot>) {
  const { environment } = collected;
  const canRefresh = load !== undefined;
  let current: Snapshot = { ...collected, canRefresh };
  let running: Promise<boolean> | undefined;

  async function loadOnce() {
    if (!load) return false;
    try {
      current = { ...(await load()), environment, canRefresh };
      console.log(`Loaded ${String(current.pullRequests.length)} pull requests.`);
      return true;
    } catch (error) {
      // Only the message, as the error also contains the request.
      const reason = error instanceof Error ? error.message : 'unknown error';
      console.error(`Loading the pull requests failed: ${reason}`);
      return false;
    }
  }

  return {
    canRefresh,
    current: () => current,
    /**
     * Loads the pull requests and returns whether that worked. If not, the previous ones stay.
     * Whoever asks while they are being loaded, for example on another device, waits for the same.
     */
    refresh: () =>
      (running ??= loadOnce().finally(() => {
        running = undefined;
      })),
  };
}

export type List = ReturnType<typeof createList>;
