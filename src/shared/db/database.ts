import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { migrations } from './migrations';

let db: SQLiteDatabase | undefined;

export function database(): SQLiteDatabase {
  if (db) return db;
  const opened = openDatabaseSync('logos.db');
  opened.execSync('pragma journal_mode = wal');
  const version = opened.getFirstSync<{ user_version: number }>('pragma user_version')?.user_version ?? 0;
  for (let i = version; i < migrations.length; i++) {
    opened.withTransactionSync(() => {
      opened.execSync(migrations[i]);
      opened.execSync(`pragma user_version = ${i + 1}`);
    });
  }
  return (db = opened);
}

export const transaction = (work: () => void) => database().withTransactionSync(work);

/** Closes the database; the next call opens it again. Tests use it to start clean. */
export function closeDatabase() {
  db?.closeSync();
  db = undefined;
}
