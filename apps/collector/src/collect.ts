import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { InstallationData } from '@orghanize/core';
import { fetchSnapshot } from '@orghanize/github';

/** Writes the data of a preview. Everything in it becomes public. */
export async function collect(login: string, token: string, file: string): Promise<void> {
  const snapshot = await fetchSnapshot(login, token);
  const data: InstallationData = { environment: 'preview', status: 'ready', snapshot };
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data));
}
