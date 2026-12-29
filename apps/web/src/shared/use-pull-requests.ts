import { pullRequestSnapshotStateSchema } from '@orghanize/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loadJson } from './load-json.ts';

const queryKey = ['pull-requests'];

/** What is known about the pull requests. They are loaded once, however many parts use them. */
export function usePullRequests() {
  const { data, isError } = useQuery({
    queryKey,
    queryFn: () => loadJson('./pull-requests.json', pullRequestSnapshotStateSchema),
    retry: false,
    refetchInterval: ({ state: { data, status } }) => {
      if (!data) return false;
      if (status === 'error') return 5000; // perhaps the connection is only interrupted
      return data.status === 'loading' ? 1000 : false; // newer ones follow soon
    },
  });
  return {
    data,
    /** Whether the latest request failed. There may still be older data. */
    isError,
    /** Whether the server is loading newer ones, as far as it can be reached. */
    isServerLoading: data?.status === 'loading' && !isError,
  };
}

/** Asks the server to load newer pull requests. Their status then says how that is going. */
export function useRefresh() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await fetch('./refresh', { method: 'POST' });
      if (!response.ok) throw new Error(`Refreshing failed: ${String(response.status)}`);
    },
    networkMode: 'always', // fails without a connection instead of waiting for it
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}
