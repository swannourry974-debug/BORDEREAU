// Vérifie le chemin réellement emprunté par une fonction serveur :
// createClientFromRequest(request).integrations.Core.UploadPrivateFile(...)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DB } from '../server/db';
import { bindFunctionContext, createClientFromRequest } from '../server/sdk';
import { UPLOAD_LIMITS } from '../server/uploadQuota';
import { memoryDb } from './memory-db';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);
const HTML = new TextEncoder().encode('<!doctype html><script>alert(1)</script>');

const user = { id: 'u-42', email: 'voyageur@test.fr', full_name: 'Voyageur', role: 'lecteur', data: {} };

function clientFor(db: DB, user_: unknown = user) {
  const puts: Array<{ key: string; size: number; type?: string }> = [];
  const env = {
    FILES: {
      async put(key: string, bytes: Uint8Array, options?: { httpMetadata?: { contentType?: string } }) {
        puts.push({ key, size: bytes.length, type: options?.httpMetadata?.contentType });
      },
    },
  };
  const request = new Request('https://internal/test-sdk');
  bindFunctionContext(request, { db, env: env as never, user: user_ as never, request });
  return { client: createClientFromRequest(request), puts };
}

test('une fonction dépose un fichier privé pour son utilisateur', async () => {
  const { client, puts } = clientFor(memoryDb());

  const file = new File([PNG], 'Carte embarquement.png', { type: 'image/png' });
  const out = await client.integrations.Core.UploadPrivateFile({ file });

  assert.match(out.file_uri, /^r2:\/\/private\/u-42\//);
  assert.equal(out.file_url, `/api/files/${out.file_uri.slice('r2://'.length)}`);
  assert.equal(puts.length, 1);
  assert.match(puts[0].key, /^private\/u-42\/[0-9a-f-]+-Carte_embarquement\.png$/);
  assert.equal(puts[0].type, 'image/png');
});

test('le quota de cet utilisateur est bien écrit avec context.db', async () => {
  const db = memoryDb();
  await clientFor(db).client.integrations.Core.UploadPrivateFile({
    file: new File([PNG], 'photo.png', { type: 'image/png' }),
  });

  const row = await db.first<{ count: number; bytes: number }>(
    'SELECT count, bytes FROM upload_quota WHERE user_id = ?',
    'u-42',
  );
  assert.ok(row, 'aucune ligne de quota écrite : context.db absent ?');
  assert.deepEqual({ count: row.count, bytes: row.bytes }, { count: 1, bytes: PNG.length });
});

test('UploadFile public reste accessible sous public/', async () => {
  const { client, puts } = clientFor(memoryDb());
  const out = await client.integrations.Core.UploadFile({
    file: new File([PNG], 'vitrine.png', { type: 'image/png' }),
  });
  assert.match(out.file_uri, /^r2:\/\/public\//);
  assert.match(puts[0].key, /^public\//);
});

test('un HTML est refusé et ne consomme pas de quota', async () => {
  const db = memoryDb();
  const { client, puts } = clientFor(db);
  await assert.rejects(
    () => client.integrations.Core.UploadPrivateFile({ file: new File([HTML], 'page.png', { type: 'image/png' }) }),
    { status: 415 },
  );
  assert.equal(puts.length, 0);
  assert.equal(await db.first('SELECT count FROM upload_quota WHERE user_id = ?', 'u-42'), null);
});

test('au-delà du plafond, le dépôt échoue en 429 sans écrire le fichier', async () => {
  const db = memoryDb();
  await db.run(
    'INSERT INTO upload_quota (user_id, count, count_since, bytes, bytes_since) VALUES (?, ?, ?, ?, ?)',
    'u-42',
    UPLOAD_LIMITS.maxFilesPerHour,
    Date.now(),
    0,
    Date.now(),
  );
  const { client, puts } = clientFor(db);
  await assert.rejects(
    () => client.integrations.Core.UploadPrivateFile({ file: new File([PNG], 'photo.png', { type: 'image/png' }) }),
    { status: 429 },
  );
  assert.equal(puts.length, 0);
});
