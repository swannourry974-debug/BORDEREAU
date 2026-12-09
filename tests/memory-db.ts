// Petite base D1 en mémoire (node:sqlite) pour les tests du serveur.
import { DatabaseSync } from 'node:sqlite';
import { DB } from '../server/db';

export function memoryDb(): DB {
  return new DB(memoryD1() as never);
}

/** Même base, exposée comme binding D1 pour appeler le Worker complet. */
export function memoryD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
  CREATE TABLE users (
    id            TEXT PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    full_name     TEXT,
    role          TEXT NOT NULL DEFAULT 'lecteur',
    data          TEXT NOT NULL DEFAULT '{}',
    provider      TEXT NOT NULL DEFAULT 'password',
    provider_id   TEXT,
    created_date  TEXT NOT NULL,
    updated_date  TEXT NOT NULL
  );
  CREATE TABLE sessions (
    token_hash   TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL,
    created_date TEXT NOT NULL,
    expires_date TEXT NOT NULL,
    user_agent   TEXT
  );
  CREATE TABLE entity_rows (
    entity        TEXT NOT NULL,
    id            TEXT NOT NULL,
    doc           TEXT NOT NULL,
    created_by    TEXT,
    created_by_id TEXT,
    created_date  TEXT NOT NULL,
    updated_date  TEXT NOT NULL,
    PRIMARY KEY (entity, id)
  );
  CREATE TABLE audit_log (
    id           TEXT PRIMARY KEY,
    actor_email  TEXT,
    action       TEXT NOT NULL,
    entity       TEXT,
    record_id    TEXT,
    detail       TEXT,
    created_date TEXT NOT NULL
  );
  CREATE TABLE upload_quota (
    user_id     TEXT PRIMARY KEY,
    count       INTEGER NOT NULL DEFAULT 0,
    count_since INTEGER NOT NULL,
    bytes       INTEGER NOT NULL DEFAULT 0,
    bytes_since INTEGER NOT NULL
  );
  CREATE TABLE rate_limits (
    key          TEXT PRIMARY KEY,
    count        INTEGER NOT NULL DEFAULT 0,
    window_start TEXT NOT NULL
  )`);

  const d1 = {
    prepare(sql: string) {
      let params: unknown[] = [];
      return {
        bind(...values: unknown[]) {
          params = values.map((value) => (value === undefined ? null : value));
          return this;
        },
        async first<T>() {
          return (sqlite.prepare(sql).get(...(params as never[])) as T) ?? null;
        },
        async all<T>() {
          return { results: sqlite.prepare(sql).all(...(params as never[])) as T[] };
        },
        async run() {
          const info = sqlite.prepare(sql).run(...(params as never[]));
          return { success: true, meta: { changes: Number(info.changes) } };
        },
      };
    },
  };

  return d1;
}
