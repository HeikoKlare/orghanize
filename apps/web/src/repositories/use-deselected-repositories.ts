import { useMemo } from 'react';
import { z } from 'zod';
import { useStored } from '../shared/use-stored.ts';

/**
 * Stores the deselected repositories instead of the selected ones, so that a repository that
 * appears later is selected.
 */
const storedSchema = z.array(z.string());

/** The repositories whose pull requests are hidden. Remembered by the browser. */
export function useDeselectedRepositories() {
  const [stored, setStored] = useStored('orghanize.deselectedRepositories', storedSchema, []);
  const deselected: ReadonlySet<string> = useMemo(() => new Set(stored), [stored]);
  const change = (changed: ReadonlySet<string>) => {
    setStored([...changed]);
  };
  return [deselected, change] as const;
}
