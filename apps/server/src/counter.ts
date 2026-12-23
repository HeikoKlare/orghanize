import { DatabaseSync } from 'node:sqlite';

/** A counter in an SQLite file, to try out storage and updates. */
export function openCounter(file: string) {
  const database = new DatabaseSync(file);
  database.exec(`
    CREATE TABLE IF NOT EXISTS counter (id INTEGER PRIMARY KEY CHECK (id = 1), value INTEGER NOT NULL);
    INSERT OR IGNORE INTO counter VALUES (1, 0);
  `);
  const read = database.prepare('SELECT value FROM counter');
  const add = database.prepare('UPDATE counter SET value = value + 1');

  return {
    value: () => Number(read.get()?.['value']),
    increment: () => {
      add.run();
    },
    close: () => {
      database.close();
    },
  };
}

export type Counter = ReturnType<typeof openCounter>;
