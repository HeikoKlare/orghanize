import { pageDataSchema } from '@orghanize/core';
import { useQuery } from '@tanstack/react-query';

async function loadPageData() {
  // GitHub Pages lets browsers reuse files for ten minutes, which would hide a refresh.
  const response = await fetch('./snapshot.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Loading the data failed: ${String(response.status)}`);
  return pageDataSchema.parse(await response.json());
}

/** The collected data, or why there is none. It is loaded once, however many parts of the page use it. */
export function usePageData() {
  return useQuery({
    queryKey: ['page-data'],
    queryFn: loadPageData,
    retry: false,
    refetchInterval: ({ state: { data } }) =>
      data && 'status' in data && data.status === 'loading' ? 1000 : false,
  });
}
