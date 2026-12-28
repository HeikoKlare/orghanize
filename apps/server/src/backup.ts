import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';

/** Copies the database while the server is running. Keeps one copy per weekday. */
export async function backUp(folder: string, now: Date) {
  const database = new DatabaseSync(path.join(folder, 'orghanize.db'), { readOnly: true });
  try {
    mkdirSync(path.join(folder, 'backup'), { recursive: true });
    await backup(database, path.join(folder, 'backup', `${String(now.getDay())}.db`));
  } finally {
    database.close();
  }
}

if (import.meta.main) await backUp(process.env['DATA_DIR'] ?? '.', new Date());
