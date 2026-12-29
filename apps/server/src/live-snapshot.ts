import type { Snapshot } from '@orghanize/core';

/**
 * The snapshot that this installation shows. At first the one that came with the version, then the
 * one of the latest successful refresh. Kept in memory only, as every start loads it again.
 * Without `load`, it cannot be refreshed.
 */
export function createLiveSnapshot(collected: Snapshot, load?: () => Promise<Snapshot>) {
  const { environment } = collected;
  const canRefresh = load !== undefined;
  let latest = collected;
  let running: Promise<boolean> | undefined;

  async function loadOnce() {
    if (!load) return false;
    try {
      latest = await load();
      console.log(`Loaded ${String(latest.pullRequests.length)} pull requests.`);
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
    current: (): Snapshot => ({
      ...latest,
      environment,
      canRefresh,
      isRefreshing: running !== undefined,
    }),
    /**
     * Loads a new snapshot and returns whether that worked. If not, the previous one stays.
     * Whoever asks while it is being loaded, for example on another device, waits for the same.
     */
    refresh: () =>
      (running ??= loadOnce().finally(() => {
        running = undefined;
      })),
  };
}

export type LiveSnapshot = ReturnType<typeof createLiveSnapshot>;
