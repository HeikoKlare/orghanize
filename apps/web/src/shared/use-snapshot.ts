import { snapshotSchema } from '@orghanize/core';
import { useQuery } from '@tanstack/react-query';

async function loadSnapshot() {
  // GitHub Pages lets browsers reuse files for ten minutes, which would hide a refresh.
  const response = await fetch('./snapshot.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Loading the snapshot failed: ${String(response.status)}`);
  return snapshotSchema.parse(await response.json());
}

/** The collected data. It is loaded once, however many parts of the page use it. */
export function useSnapshot() {
  return useQuery({ queryKey: ['snapshot'], queryFn: loadSnapshot, retry: false });
}
