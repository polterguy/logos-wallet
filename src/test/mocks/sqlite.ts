import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

/** expo-sqlite's synchronous API over Node's SQLite, so tests run the app's real SQL. */
export function openDatabaseSync() {
  const db = new DatabaseSync(':memory:');
  let depth = 0;
  return {
    execSync: (sql: string) => db.exec(sql),
    runSync: (sql: string, params: SQLInputValue[] = []) => {
      const r = db.prepare(sql).run(...params);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    getAllSync: (sql: string, params: SQLInputValue[] = []) =>
      db
        .prepare(sql)
        .all(...params)
        .map((r) => ({ ...r })),
    getFirstSync: (sql: string, params: SQLInputValue[] = []) => {
      const r = db.prepare(sql).get(...params);
      return r ? { ...r } : null;
    },
    withTransactionSync: (work: () => void) => {
      if (depth++) {
        work();
        depth--;
        return;
      }
      db.exec('begin');
      try {
        work();
        db.exec('commit');
      } catch (e) {
        db.exec('rollback');
        throw e;
      } finally {
        depth--;
      }
    },
    closeSync: () => db.close(),
  };
}
