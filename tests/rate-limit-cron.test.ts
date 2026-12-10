// Une instance qui reste chaude ne relance pas ensureSchema. L'appel cron
// doit donc purger lui aussi les vieilles fenêtres de limite.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DB, RATE_LIMIT_MAX_WINDOW_MS } from '../server/db';
import worker from '../server/index';
import { memoryD1 } from './memory-db';

function freshEnv() {
  return {
    DB: memoryD1(),
    APP_ORIGIN: 'http://localhost',
    CRON_SECRET: 'secret-test',
  } as never;
}

function cron(env: never, secret: string | null): Promise<Response> {
  return worker.fetch(
    new Request('http://localhost/api/cron/purgerLimites', {
      method: 'POST',
      headers: secret === null ? {} : { 'X-Cron-Secret': secret },
    }),
    env,
  );
}

async function insert(database: DB, key: string, startedMsAgo: number) {
  await database.run(
    'INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)',
    key,
    new Date(Date.now() - startedMsAgo).toISOString(),
  );
}

test('le cron refuse un appel sans secret', async () => {
  const env = freshEnv();
  assert.equal((await cron(env, null)).status, 401);
  assert.equal((await cron(env, 'mauvais')).status, 401);
});

test('le cron purge les fenêtres finies', async () => {
  const env = freshEnv() as { DB: never };
  // Premier appel : ensureSchema s'exécute, puis le module reste chaud.
  await worker.fetch(new Request('http://localhost/api/health'), env as never);

  const database = new DB(env.DB);
  await insert(database, 'login:ancienne', RATE_LIMIT_MAX_WINDOW_MS + 60_000);
  await insert(database, 'login:recente', 5 * 60_000);

  const response = await cron(env as never, 'secret-test');
  assert.equal(response.status, 200);
  const body = (await response.json()) as { purged: number };
  assert.equal(body.purged, 1);

  const rows = await database.all<{ key: string }>('SELECT key FROM rate_limits ORDER BY key');
  assert.deepEqual(rows.map((row) => row.key), ['login:recente']);
});

test('les autres tâches cron purgent aussi', async () => {
  const env = freshEnv() as { DB: never };
  await worker.fetch(new Request('http://localhost/api/health'), env as never);

  const database = new DB(env.DB);
  await insert(database, 'signup:ancienne', RATE_LIMIT_MAX_WINDOW_MS + 60_000);

  // Tâche inconnue : la purge passe avant la recherche du gestionnaire.
  const response = await worker.fetch(
    new Request('http://localhost/api/cron/tacheInconnue', {
      method: 'POST',
      headers: { 'X-Cron-Secret': 'secret-test' },
    }),
    env as never,
  );
  assert.equal(response.status, 404);
  const rows = await database.all('SELECT key FROM rate_limits');
  assert.equal(rows.length, 0);
});
