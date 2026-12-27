import { deselectedRepositoriesSchema } from '@orghanize/core';
import { useState } from 'react';

const storageKey = 'orghanize.deselectedRepositories';

function load(): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return new Set(deselectedRepositoriesSchema.parse(stored));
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
