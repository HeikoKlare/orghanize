import { readFileSync } from 'node:fs';
import { snapshotSchema, type Snapshot } from '@orghanize/core';
import { fetchSnapshot } from '@orghanize/github';

/** Reads the data that came with the version and adds which installation this is. */
export function readSnapshot(file: string, environment: string | undefined): Snapshot {
  // Without an environment, the app would call itself a preview.
  if (environment !== 'staging' && environment !== 'production') {
    throw new Error('Set ENVIRONMENT to staging or production.');
  }
  const collected = snapshotSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  return { ...collected, environment };
}

/** Loads the current data. The message of an error never contains the token. */
export async function loadFromGithub(
  user: string,
  token: string,
  apiUrl?: string,
): Promise<Snapshot> {
  try {
    return await fetchSnapshot(user, token, apiUrl);
  } catch (error) {
    // The message may be the answer of a proxy that repeats the request.
    if (error instanceof Error) error.message = error.message.replaceAll(token, '***');
    throw error;
  }
}
