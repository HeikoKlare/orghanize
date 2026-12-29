import { installationSchema } from '@orghanize/core';
import { useQuery } from '@tanstack/react-query';
import { loadJson } from './load-json.ts';

/** Where the app is running. The same build runs everywhere, so it has to ask. */
export function useInstallation() {
  return useQuery({
    queryKey: ['installation'],
    queryFn: () => loadJson('./installation.json', installationSchema),
    retry: false,
  });
}
