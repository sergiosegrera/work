// Pi Durable's SQLite storage on `bun:sqlite`: its portable core takes any
// database with this small asynchronous face.
import { Database } from "bun:sqlite";
import type {
  SqliteDatabase,
  SqliteExecutor,
  SqliteValue,
} from "@earendil-works/chord/sqlite";

function executor(
  db: Database,
  run: <T>(operation: () => T) => Promise<T>,
): SqliteExecutor {
  return {
    exec: (sql) => run(() => void db.exec(sql)),
    run: (sql, ...params) => run(() => void db.query(sql).run(...params)),
    runCounted: (sql, ...params) =>
      run(() => db.query(sql).run(...params).changes),
    get: <T>(sql: string, ...params: SqliteValue[]) =>
      run(() => (db.query(sql).get(...params) as T | null) ?? undefined),
    all: <T>(sql: string, ...params: SqliteValue[]) =>
      run(() => db.query(sql).all(...params) as T[]),
  };
}

export function bunSqliteDatabase(path: string): SqliteDatabase {
  const db = new Database(path, { create: true });
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA synchronous = NORMAL");
  db.exec("PRAGMA busy_timeout = 5000");

  // One thing at a time, so nothing slips into an open transaction.
  let tail: Promise<unknown> = Promise.resolve();
  const queue = <T>(operation: () => T | Promise<T>) => {
    const result = tail.then(operation);
    tail = result.catch(() => {});
    return result;
  };

  return {
    ...executor(db, queue),
    transaction: (callback) =>
      queue(async () => {
        db.exec("BEGIN IMMEDIATE");
        let active = true;
        const inTransaction = executor(db, async (operation) => {
          if (!active) throw new Error("The transaction has ended");
          return operation();
        });
        try {
          const result = await callback(inTransaction);
          db.exec("COMMIT");
          return result;
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        } finally {
          active = false;
        }
      }),
    close: () => queue(() => db.close()),
  };
}
