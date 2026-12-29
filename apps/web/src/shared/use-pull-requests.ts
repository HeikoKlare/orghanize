import { pullRequestSnapshotStateSchema } from '@orghanize/core';
import { useQuery } from '@tanstack/react-query';
import { loadJson } from './load-json.ts';

/** What is known about the pull requests. They are loaded once, however many parts use them. */
export function usePullRequests() {
  return useQuery({
    queryKey: ['pull-requests'],
    queryFn: () => loadJson('./pull-requests.json', pullRequestSnapshotStateSchema),
    retry: false,
    refetchInterval: ({ state: { data, status } }) => {
      if (!data) return false;
      if (status === 'error') return 5000; // perhaps the connection is only interrupted
      return data.status === 'loading' ? 1000 : false; // newer ones follow soon
    },
  });
}
