import { installationDataSchema } from '@orghanize/core';
import { useQuery } from '@tanstack/react-query';

async function loadInstallationData() {
  // GitHub Pages lets browsers reuse files for ten minutes, which would hide a refresh.
  const response = await fetch('./snapshot.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Loading the data failed: ${String(response.status)}`);
  return installationDataSchema.parse(await response.json());
}

/** The data of this installation. It is loaded once, however many parts of the page use it. */
export function useInstallationData() {
  return useQuery({
    queryKey: ['installation-data'],
    queryFn: loadInstallationData,
    retry: false,
    refetchInterval: ({ state }) => (state.data?.status === 'loading' ? 1000 : false),
  });
}
