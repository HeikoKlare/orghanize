import type { ZodType } from 'zod';

/** Loads a file next to the page, or what a server answers in its place, and checks its format. */
export async function loadJson<T>(url: string, schema: ZodType<T>): Promise<T> {
  // GitHub Pages lets browsers reuse files for ten minutes, which would hide a refresh.
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Loading ${url} failed: ${String(response.status)}`);
  return schema.parse(await response.json());
}
