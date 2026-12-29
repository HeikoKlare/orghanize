import { readFileSync } from 'node:fs';
import { snapshotSchema, type Snapshot } from '@orghanize/core';

/** Reads the collected data and adds which installation this is. */
export function readSnapshot(file: string, environment: string | undefined): Snapshot {
  // Without an environment, the app would call itself a preview.
  if (environment !== 'staging' && environment !== 'production') {
    throw new Error('Set ENVIRONMENT to staging or production.');
  }
  const collected = snapshotSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  return { ...collected, environment };
}
