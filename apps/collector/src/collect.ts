import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { snapshotSchema } from '@orghanize/core';
import { fetchOpenPullRequests } from '@orghanize/github';

/** Writes the snapshot that the web app shows. Everything in it becomes public. */
export async function collect(login: string, token: string, file: string): Promise<void> {
  const pullRequests = await fetchOpenPullRequests(login, token);
  const snapshot = snapshotSchema.parse({ pullRequests });
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(snapshot));
}
