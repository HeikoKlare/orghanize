import { installationDataSchema } from '@orghanize/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

const queryKey = ['installation-data'];

async function loadInstallationData() {
  // GitHub Pages lets browsers reuse files for ten minutes, which would hide a refresh.
  const response = await fetch('./snapshot.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Loading the data failed: ${String(response.status)}`);
  return installationDataSchema.parse(await response.json());
}

/** The data of this installation. It is loaded once, however many parts of the page use it. */
export function useInstallationData() {
  const { data, isError } = useQuery({
    queryKey,
    queryFn: loadInstallationData,
    retry: false,
    // While the server is loading, newer data follows soon.
    refetchInterval: ({ state }) => (state.data?.status === 'loading' ? 1000 : false),
  });
  return {
    data,
    /** Whether the latest attempt to get the data failed. There may still be older data. */
    isError,
    /** Whether the server is loading newer data, as far as it can be reached. */
    isServerLoading: data?.status === 'loading' && !isError,
  };
}

/** Asks the server to load newer data. The data of the installation then says how that is going. */
export function useRefresh() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await fetch('./refresh', { method: 'POST' });
      if (!response.ok) throw new Error(`Refreshing failed: ${String(response.status)}`);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}
