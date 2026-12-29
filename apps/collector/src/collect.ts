import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { PullRequestData } from '@orghanize/core';
import { fetchSnapshot } from '@orghanize/github';

/** Writes the pull requests for a preview. Everything in the file becomes public. */
export async function collect(login: string, token: string, file: string): Promise<void> {
  const snapshot = await fetchSnapshot(login, token);
  const data: PullRequestData = { status: 'ready', snapshot };
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data));
}
