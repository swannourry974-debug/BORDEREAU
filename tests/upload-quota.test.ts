import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UPLOAD_LIMITS, decideUpload, emptyState, reserveUpload } from '../server/uploadQuota';
import { memoryDb } from './memory-db';

const NOW = 1_700_000_000_000;
const MO = 1024 * 1024;

test('accepte 20 fichiers par heure, refuse le 21e', async () => {
  const db = memoryDb();
  let accepted = 0;
  for (let i = 0; i < UPLOAD_LIMITS.maxFilesPerHour + 1; i += 1) {
    const decision = await reserveUpload(db, 'u1', 1000, NOW + i);
    if (decision.allowed) accepted += 1;
    else assert.equal(decision.status, 429);
  }
  assert.equal(accepted, UPLOAD_LIMITS.maxFilesPerHour);
});

test('deux envois simultanés du même compte ne dépassent pas le plafond', async () => {
  const db = memoryDb();
  const decisions = await Promise.all(
    Array.from({ length: 30 }, () => reserveUpload(db, 'u1', 1000, NOW)),
  );

  const accepted = decisions.filter((decision) => decision.allowed).length;
  assert.equal(accepted, UPLOAD_LIMITS.maxFilesPerHour, `${accepted} envois acceptés`);

  const row = await db.first<{ count: number; bytes: number }>(
    'SELECT count, bytes FROM upload_quota WHERE user_id = ?',
    'u1',
  );
  assert.equal(row?.count, UPLOAD_LIMITS.maxFilesPerHour);
  assert.equal(row?.bytes, UPLOAD_LIMITS.maxFilesPerHour * 1000);
});

test("des envois simultanés ne dépassent pas non plus le volume d'un jour", async () => {
  const db = memoryDb();
  const size = 10 * MO;
  const decisions = await Promise.all(
    Array.from({ length: 8 }, () => reserveUpload(db, 'u2', size, NOW)),
  );

  const accepted = decisions.filter((decision) => decision.allowed).length;
  assert.equal(accepted, UPLOAD_LIMITS.maxBytesPerDay / size);
  const row = await db.first<{ bytes: number }>('SELECT bytes FROM upload_quota WHERE user_id = ?', 'u2');
  assert.equal(row?.bytes, UPLOAD_LIMITS.maxBytesPerDay);
});

test('réinitialise les fenêtres après une heure et après 24 h', () => {
  const byCount = { count: 20, countSince: NOW, bytes: 0, bytesSince: NOW };
  assert.equal(decideUpload(byCount, 1000, NOW + 3_600_001).allowed, true);

  // Volume journalier saturé : refusé après une heure, accepté le lendemain.
  const byBytes = { ...byCount, count: 0, bytes: UPLOAD_LIMITS.maxBytesPerDay, bytesSince: NOW };
  assert.equal(decideUpload(byBytes, 1000, NOW + 3_600_001).allowed, false);
  assert.equal(decideUpload(byBytes, 1000, NOW + 86_400_001).allowed, true);
});

test('refuse un fichier trop lourd ou vide', async () => {
  const db = memoryDb();
  assert.equal((await reserveUpload(db, 'u3', UPLOAD_LIMITS.maxFileBytes + 1, NOW)).status, 413);
  assert.equal((await reserveUpload(db, 'u3', 0, NOW)).status, 400);
  assert.equal(await db.first('SELECT count FROM upload_quota WHERE user_id = ?', 'u3'), null);
});

test("n'écrit rien en base quand l'envoi est refusé", async () => {
  const db = memoryDb();
  await db.run(
    'INSERT INTO upload_quota (user_id, count, count_since, bytes, bytes_since) VALUES (?, ?, ?, ?, ?)',
    'u4',
    UPLOAD_LIMITS.maxFilesPerHour,
    NOW,
    0,
    NOW,
  );

  const decision = await reserveUpload(db, 'u4', 1000, NOW + 10);
  assert.equal(decision.allowed, false);
  const row = await db.first<{ count: number; bytes: number }>(
    'SELECT count, bytes FROM upload_quota WHERE user_id = ?',
    'u4',
  );
  assert.deepEqual({ ...row }, { count: UPLOAD_LIMITS.maxFilesPerHour, bytes: 0 });
});

test('persiste le quota quand il accepte', async () => {
  const db = memoryDb();
  const decision = await reserveUpload(db, 'u5', 2 * MO, NOW);
  assert.equal(decision.allowed, true);
  assert.deepEqual(
    { ...(await db.first('SELECT count, count_since, bytes, bytes_since FROM upload_quota WHERE user_id = ?', 'u5')) },
    { count: 1, count_since: NOW, bytes: 2 * MO, bytes_since: NOW },
  );
});

test('decideUpload reste la décision pure de référence', () => {
  assert.equal(decideUpload(emptyState(NOW), 1000, NOW).allowed, true);
  assert.equal(decideUpload(emptyState(NOW), 0, NOW).status, 400);
});
