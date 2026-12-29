import { snapshotSchema } from '@orghanize/core';
import { useQuery } from '@tanstack/react-query';
import { loadJson } from './load-json.ts';

/** The collected pull requests. They are loaded once, however many parts of the page use them. */
export function usePullRequests() {
  return useQuery({
    queryKey: ['pull-requests'],
    queryFn: () => loadJson('./pull-requests.json', snapshotSchema),
    retry: false,
  });
}
