// Le point_relais_id du profil n'ouvre l'accès aux commandes que si le
// PointRelais existe, est validé et porte l'e-mail du compte.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSession, createUser, userFromRequest } from '../server/auth';
import { DB } from '../server/db';
import { memoryDb } from './memory-db';

const now = () => new Date().toISOString();

async function addRelay(db: DB, id: string, doc: Record<string, unknown>): Promise<void> {
  await db.run(
    'INSERT INTO entity_rows (entity, id, doc, created_by, created_by_id, created_date, updated_date) VALUES (?, ?, ?, NULL, NULL, ?, ?)',
    'PointRelais',
    id,
    JSON.stringify(doc),
    now(),
    now(),
  );
}

async function sessionUser(db: DB, data: Record<string, unknown>) {
  const created = await createUser(db, { email: 'relais@test.fr', role: 'relais', data });
  const { token } = await createSession(db, created.id);
  const request = new Request('http://localhost/api/auth/me', {
    headers: { Cookie: `bordero_session=${token}` },
  });
  return userFromRequest(db, request);
}

test('conserve le lien vers un relais validé au nom du compte', async () => {
  const db = memoryDb();
  await addRelay(db, 'relais-1', { gerant_email: 'relais@test.fr', validation_admin: 'valide', actif: true });
  const user = await sessionUser(db, { point_relais_id: 'relais-1', point_relais_nom: 'Café' });
  assert.equal(user?.data.point_relais_id, 'relais-1');
});

test("ignore un relais dont le gérant n'est pas le compte connecté", async () => {
  const db = memoryDb();
  await addRelay(db, 'relais-1', { gerant_email: 'victime@test.fr', validation_admin: 'valide' });
  const user = await sessionUser(db, { point_relais_id: 'relais-1', point_relais_nom: 'Café' });
  assert.equal(user?.data.point_relais_id, undefined);
  assert.equal(user?.data.point_relais_nom, undefined);
});

test('ignore un relais non validé', async () => {
  const db = memoryDb();
  await addRelay(db, 'relais-1', { gerant_email: 'relais@test.fr', validation_admin: 'en_attente' });
  assert.equal((await sessionUser(db, { point_relais_id: 'relais-1' }))?.data.point_relais_id, undefined);
});

test('ignore un relais supprimé', async () => {
  const db = memoryDb();
  assert.equal((await sessionUser(db, { point_relais_id: 'relais-absent' }))?.data.point_relais_id, undefined);
});
