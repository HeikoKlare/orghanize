import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { PullRequestSnapshotState } from '@orghanize/core';
import { fetchPullRequestSnapshot } from '@orghanize/github';

/** Writes the pull requests for a preview. Everything in the file becomes public. */
export async function collect(login: string, token: string, file: string): Promise<void> {
  const snapshot = await fetchPullRequestSnapshot(login, token);
  const data: PullRequestSnapshotState = { status: 'ready', snapshot };
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data));
}
