import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { snapshotSchema } from '@orghanize/core';
import { fetchOpenPullRequests } from '@orghanize/github';

/** Writes the snapshot that the web app shows. Everything in it becomes public. */
export async function collect(login: string, token: string, file: string): Promise<void> {
  // Taken first, so that the data is never older than the page says.
  const collectedAt = new Date().toISOString();
  const pullRequests = await fetchOpenPullRequests(login, token);
  const snapshot = snapshotSchema.parse({ collectedAt, pullRequests });
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(snapshot));
}
