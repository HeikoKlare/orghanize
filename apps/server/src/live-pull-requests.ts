import type { PullRequestSnapshotState, PullRequestSnapshot } from '@orghanize/core';

/** The pull requests of a server. Kept in memory only, as every start loads them again. */
export function createLivePullRequests(load: () => Promise<PullRequestSnapshot>) {
  let snapshot: PullRequestSnapshot | undefined;
  let data: PullRequestSnapshotState = { status: 'loading' };
  let isLoading = false;

  return {
    current: () => data,
    /** Loads them, unless that is already happening. If it fails, the previous ones stay. */
    refresh: async () => {
      if (isLoading) return;
      isLoading = true;
      data = { status: 'loading', snapshot };
      try {
        snapshot = await load();
        data = { status: 'ready', snapshot };
        console.log(`Loaded ${String(snapshot.pullRequests.length)} pull requests.`);
      } catch (error) {
        data = { status: 'failed', snapshot };
        const reason = error instanceof Error ? error.message : 'unknown error';
        console.error(`Loading the pull requests failed: ${reason}`);
      } finally {
        isLoading = false;
      }
    },
  };
}
