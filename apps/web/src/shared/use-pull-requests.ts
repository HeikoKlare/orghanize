import { pullRequestSnapshotStateSchema } from '@orghanize/core';
import { useQuery } from '@tanstack/react-query';
import { loadJson } from './load-json.ts';

/** What is known about the pull requests. They are loaded once, however many parts of the page use them. */
export function usePullRequests() {
  return useQuery({
    queryKey: ['pull-requests'],
    queryFn: () => loadJson('./pull-requests.json', pullRequestSnapshotStateSchema),
    retry: false,
    // While they are being loaded elsewhere, an answer follows soon.
    refetchInterval: ({ state }) => (state.data?.status === 'loading' ? 1000 : false),
  });
}
