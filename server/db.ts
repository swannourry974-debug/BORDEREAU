// Accès D1 minimal, abstrait pour tourner sur Workers (env.DB) comme en local (node:sqlite).
import type { D1Like, Env } from './types';

export class DB {
  private d1: D1Like;
  constructor(d1: D1Like) {
    this.d1 = d1;
  }

  async all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]> {
    const result = await this.d1.prepare(sql).bind(...params).all<T>();
    return (result?.results ?? []) as T[];
  }

  async first<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | null> {
    return (await this.d1.prepare(sql).bind(...params).first<T>()) ?? null;
  }

  /** Renvoie le nombre de lignes modifiées, dont dépendent les écritures conditionnelles. */
  async run(sql: string, ...params: unknown[]): Promise<number> {
    const result = (await this.d1.prepare(sql).bind(...params).run()) as
      | { meta?: { changes?: number }; changes?: number }
      | undefined;
    return Number(result?.meta?.changes ?? result?.changes ?? 0);
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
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
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash   TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  created_date TEXT NOT NULL,
  expires_date TEXT NOT NULL,
  user_agent   TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS entity_rows (
  entity       TEXT NOT NULL,
  id           TEXT NOT NULL,
  doc          TEXT NOT NULL,
  created_by   TEXT,
  created_by_id TEXT,
  created_date TEXT NOT NULL,
  updated_date TEXT NOT NULL,
  PRIMARY KEY (entity, id)
);
CREATE INDEX IF NOT EXISTS idx_entity_rows_entity ON entity_rows(entity);
CREATE INDEX IF NOT EXISTS idx_entity_rows_creator ON entity_rows(entity, created_by_id);
CREATE TABLE IF NOT EXISTS outbox (
  id           TEXT PRIMARY KEY,
  to_email     TEXT NOT NULL,
  from_name    TEXT,
  subject      TEXT,
  body         TEXT,
  status       TEXT NOT NULL DEFAULT 'en_attente',
  error        TEXT,
  attempts     INTEGER NOT NULL DEFAULT 0,
  sent_date    TEXT,
  created_date TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash   TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  created_date TEXT NOT NULL,
  expires_date TEXT NOT NULL,
  used         INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT PRIMARY KEY,
  count        INTEGER NOT NULL DEFAULT 0,
  window_start TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS upload_quota (
  user_id     TEXT PRIMARY KEY,
  count       INTEGER NOT NULL DEFAULT 0,
  count_since INTEGER NOT NULL,
  bytes       INTEGER NOT NULL DEFAULT 0,
  bytes_since INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log (
  id           TEXT PRIMARY KEY,
  actor_email  TEXT,
  action       TEXT NOT NULL,
  entity       TEXT,
  record_id    TEXT,
  detail       TEXT,
  created_date TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_date);
CREATE TABLE IF NOT EXISTS beta_signups (
  id           TEXT PRIMARY KEY,
  pass_number  TEXT NOT NULL UNIQUE,
  prenom       TEXT NOT NULL,
  email        TEXT NOT NULL UNIQUE,
  role         TEXT NOT NULL,
  ville        TEXT NOT NULL,
  detail       TEXT,
  created_date TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_beta_signups_created ON beta_signups(created_date);
`;

let schemaEnsured = false;

// La fenêtre la plus longue est d'une heure. Au-delà, une ligne de limite
// ne peut plus servir : on la supprime pour que la table ne grossisse pas
// sans fin.
export const RATE_LIMIT_MAX_WINDOW_MS = 3600_000;

export async function purgeRateLimits(database: DB, now = Date.now()): Promise<number> {
  return database.run(
    'DELETE FROM rate_limits WHERE window_start < ?',
    new Date(now - RATE_LIMIT_MAX_WINDOW_MS).toISOString(),
  );
}

export async function ensureSchema(env: Env): Promise<void> {
  if (schemaEnsured) return;
  const database = env.DB;
  for (const statement of SCHEMA.split(';')) {
    const clean = statement.trim();
    if (clean) await database.prepare(clean).run();
  }
  // Bases déjà créées : les colonnes de relance de l'outbox arrivent par ALTER.
  try {
    const info = await database.prepare('PRAGMA table_info(outbox)').all<{ name: string }>();
    const columns = new Set((info?.results ?? []).map((column) => column.name));
    if (!columns.has('attempts')) {
      await database.prepare('ALTER TABLE outbox ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0').run();
    }
    if (!columns.has('sent_date')) {
      await database.prepare('ALTER TABLE outbox ADD COLUMN sent_date TEXT').run();
    }
  } catch (error) {
    console.error('[bordero] migration outbox', error);
  }
  schemaEnsured = true;
  // Une fois par démarrage : si la purge échoue, le service répond quand même.
  try {
    await purgeRateLimits(new DB(env.DB));
  } catch (error) {
    console.error('[bordero] purge rate_limits', error);
  }
}

export function db(env: Env): DB {
  return new DB(env.DB);
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}
