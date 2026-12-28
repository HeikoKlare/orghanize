import { useState } from 'react';
import type { z } from 'zod';

function load<Value>(key: string, schema: z.ZodType<Value>, initial: Value): Value {
  try {
    const stored = localStorage.getItem(key);
    return stored === null ? initial : schema.parse(JSON.parse(stored));
  } catch {
    // Unreadable or blocked by the browser.
    return initial;
  }
}

/**
 * A choice of the user that the browser remembers. Other pages share the browser's storage, so
 * the key starts with `orghanize.`.
 */
export function useStored<Value>(
  key: `orghanize.${string}`,
  schema: z.ZodType<Value>,
  initial: Value,
) {
  const [value, setValue] = useState(() => load(key, schema, initial));
  const change = (changed: Value) => {
    setValue(changed);
    try {
      localStorage.setItem(key, JSON.stringify(changed));
    } catch {
      // Blocked or full: the choice still holds until the page is reloaded.
    }
  };
  return [value, change] as const;
}
