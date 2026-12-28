import { useState } from 'react';
import { z } from 'zod';

const storageKey = 'orghanize.deselectedRepositories';

/**
 * Stores the deselected repositories instead of the selected ones, so that a repository that
 * appears later is selected.
 */
const storedSchema = z.array(z.string());

function load(): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return new Set(storedSchema.parse(stored));
  } catch {
    // Unreadable or blocked by the browser: start with all repositories.
    return new Set();
  }
}

function save(deselected: ReadonlySet<string>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...deselected]));
  } catch {
    // Blocked or full: the selection still holds until the page is reloaded.
  }
}

/** The repositories whose pull requests are hidden. Remembered by the browser. */
export function useDeselectedRepositories() {
  const [deselected, setDeselected] = useState(load);
  const change = (changed: ReadonlySet<string>) => {
    setDeselected(changed);
    save(changed);
  };
  return [deselected, change] as const;
}
