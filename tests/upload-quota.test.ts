import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UPLOAD_LIMITS, decideUpload, emptyState, reserveUpload } from '../server/uploadQuota.ts';

const NOW = 1_700_000_000_000;
const MO = 1024 * 1024;

function fakeDb(initialState?: string) {
  const rows = new Map<string, string>();
  if (initialState) rows.set('u1', initialState);
  return {
    rows,
    async first(_sql: string, ...params: unknown[]) {
      const key = String(params[0]);
      return rows.has(key) ? { state: rows.get(key) as string } : null;
    },
    async run(_sql: string, ...params: unknown[]) {
      rows.set(String(params[0]), String(params[1]));
    },
  };
}

test('accepte 20 fichiers par heure, refuse le 21e', () => {
  let state = emptyState(NOW);
  for (let i = 0; i < UPLOAD_LIMITS.maxFilesPerHour; i += 1) {
    const decision = decideUpload(state, 1000, NOW + i);
    assert.equal(decision.allowed, true, `envoi ${i + 1} refusé`);
    state = decision.state;
  }
  const refused = decideUpload(state, 1000, NOW + 30);
  assert.equal(refused.allowed, false);
  assert.equal(refused.status, 429);
});

test('réinitialise le compteur après une heure', () => {
  const saturated = { count: UPLOAD_LIMITS.maxFilesPerHour, countSince: NOW, bytes: 0, bytesSince: NOW };
  assert.equal(decideUpload(saturated, 1000, NOW + 3_600_001).allowed, true);
});

test('refuse au-delà de 50 Mo sur 24 h', () => {
  const almostFull = {
    count: 1,
    countSince: NOW,
    bytes: UPLOAD_LIMITS.maxBytesPerDay - MO,
    bytesSince: NOW,
  };
  const refused = decideUpload(almostFull, 2 * MO, NOW + 1000);
  assert.equal(refused.allowed, false);
  assert.equal(refused.status, 429);
  assert.equal(decideUpload(almostFull, 512 * 1024, NOW + 1000).allowed, true);
});

test('refuse un fichier trop lourd ou vide', () => {
  assert.equal(decideUpload(emptyState(NOW), UPLOAD_LIMITS.maxFileBytes + 1, NOW).status, 413);
  assert.equal(decideUpload(emptyState(NOW), 0, NOW).status, 400);
});

test("n'écrit rien en base quand l'envoi est refusé", async () => {
  const saturated = { count: UPLOAD_LIMITS.maxFilesPerHour, countSince: NOW, bytes: 0, bytesSince: NOW };
  const db = fakeDb(JSON.stringify(saturated));
  const decision = await reserveUpload(db, 'u1', 1000, NOW + 10);
  assert.equal(decision.allowed, false);
  assert.equal(db.rows.get('u1'), JSON.stringify(saturated));
});

test('persiste le quota quand il accepte', async () => {
  const db = fakeDb();
  const decision = await reserveUpload(db, 'u1', 2 * MO, NOW);
  assert.equal(decision.allowed, true);
  assert.deepEqual(JSON.parse(db.rows.get('u1') as string), { count: 1, countSince: NOW, bytes: 2 * MO, bytesSince: NOW });
});
