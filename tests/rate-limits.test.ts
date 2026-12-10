// La table rate_limits ne doit pas grossir sans fin : une ligne dont la
// fenêtre est finie ne sert plus.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rateLimit } from '../server/auth';
import { DB, RATE_LIMIT_MAX_WINDOW_MS, purgeRateLimits } from '../server/db';
import { memoryD1 } from './memory-db';

const NOW = Date.parse('2026-12-10T12:00:00.000Z');

async function insert(
  db: DB,
  key: string,
  count: number,
  startedMsAgo: number,
  now = NOW,
) {
  await db.run(
    'INSERT INTO rate_limits (key, count, window_start) VALUES (?, ?, ?)',
    key,
    count,
    new Date(now - startedMsAgo).toISOString(),
  );
}

test('la purge retire les fenêtres finies et garde les autres', async () => {
  const db = new DB(memoryD1());
  await insert(db, 'login:ancien', 20, RATE_LIMIT_MAX_WINDOW_MS + 60_000);
  await insert(db, 'login:recent', 3, 5 * 60_000);

  const removed = await purgeRateLimits(db, NOW);
  assert.equal(removed, 1);

  const rows = await db.all<{ key: string }>('SELECT key FROM rate_limits ORDER BY key');
  assert.deepEqual(rows.map((row) => row.key), ['login:recent']);
});

test('la purge vide la table quand toutes les fenêtres sont finies', async () => {
  const db = new DB(memoryD1());
  for (let i = 0; i < 3; i += 1) {
    await insert(db, `signup:198.51.100.${i}`, 1, RATE_LIMIT_MAX_WINDOW_MS + 120_000);
  }

  const removed = await purgeRateLimits(db, NOW);
  assert.equal(removed, 3);
  const rows = await db.all('SELECT key FROM rate_limits');
  assert.equal(rows.length, 0);
});

test('la purge ne rouvre pas un seau encore actif', async () => {
  const db = new DB(memoryD1());
  // rateLimit lit l'horloge réelle : la ligne doit donc partir de maintenant.
  const now = Date.now();
  await insert(db, 'forgot:en-cours', 10, 10 * 60_000, now);

  const removed = await purgeRateLimits(db, now);
  assert.equal(removed, 0);
  assert.equal(await rateLimit(db, 'forgot:en-cours', 10, 3600_000), false);
});

test('une rafale parallèle ne dépasse pas le plafond', async () => {
  const db = new DB(memoryD1());
  const results = await Promise.all(
    Array.from({ length: 30 }, () => rateLimit(db, 'login:rafale', 10, 900_000)),
  );
  assert.equal(results.filter((allowed) => allowed).length, 10);
  const row = await db.first<{ count: number }>(
    'SELECT count FROM rate_limits WHERE key = ?',
    'login:rafale',
  );
  assert.equal(row?.count, 10);
});

test('une fenêtre finie repart à un', async () => {
  const db = new DB(memoryD1());
  await insert(db, 'signup:finie', 10, RATE_LIMIT_MAX_WINDOW_MS + 60_000);

  assert.equal(await rateLimit(db, 'signup:finie', 10, 3600_000), true);
  const row = await db.first<{ count: number }>(
    'SELECT count FROM rate_limits WHERE key = ?',
    'signup:finie',
  );
  assert.equal(row?.count, 1);
});
