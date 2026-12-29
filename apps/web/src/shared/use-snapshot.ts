import { snapshotSchema, type Snapshot } from '@orghanize/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

const queryKey = ['snapshot'];

async function loadSnapshot(url: string, options: RequestInit) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Loading the snapshot failed: ${String(response.status)}`);
  return snapshotSchema.parse(await response.json());
}

/** The collected data. It is loaded once, however many parts of the page use it. */
export function useSnapshot() {
  return useQuery({
    queryKey,
    // GitHub Pages lets browsers reuse files for ten minutes, which would hide a refresh.
    queryFn: () => loadSnapshot('./snapshot.json', { cache: 'no-cache' }),
    retry: false,
    // The server is still loading, for example after its start. Then newer data follows soon.
    refetchInterval: ({ state }) => (state.data?.isRefreshing ? 2000 : false),
  });
}

/**
 * Lets the server load the data from GitHub, and then shows it everywhere on the page. Takes when
 * the shown data was collected, so that a failure can be matched to it.
 */
export function useRefresh() {
  const queryClient = useQueryClient();
  return useMutation<Snapshot, Error, string>({
    mutationFn: () => loadSnapshot('./refresh', { method: 'POST' }),
    networkMode: 'always', // fails without a connection instead of waiting for it
    onSuccess: async (snapshot) => {
      // An answer that is still on its way may be older.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, snapshot);
    },
    // Perhaps only the answer was lost, and the server is still loading or has already finished.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}
