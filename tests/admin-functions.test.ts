// La route /api/functions/:nom exécutait n'importe quelle fonction backend,
// y compris celles qui balaient ou réécrivent tout le catalogue, sans demander
// d'utilisateur. Ces tests figent la garde côté serveur.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSession, createUser } from '../server/auth';
import { DB } from '../server/db';
import worker from '../server/index';
import { ADMIN_FUNCTIONS } from '../server/policies';
import { memoryD1 } from './memory-db';

const d1 = memoryD1();
const database = new DB(d1 as never);
const env = { DB: d1, APP_ORIGIN: 'http://localhost' } as never;

function callFunction(name: string, token?: string): Promise<Response> {
  const headers: Record<string, string> = { Origin: 'http://localhost', 'Content-Type': 'application/json' };
  if (token) headers.Cookie = `bordero_session=${token}`;
  return worker.fetch(
    new Request(`http://localhost/api/functions/${name}`, { method: 'POST', headers, body: '{}' }),
    env,
  );
}

async function tokenFor(email: string, role: string): Promise<string> {
  const user = await createUser(database, { email, role });
  const { token } = await createSession(database, user.id);
  return token;
}

const adminFunctions = [...ADMIN_FUNCTIONS];

test('un visiteur anonyme ne peut pas lancer une fonction d’administration', async () => {
  for (const name of adminFunctions) {
    const response = await callFunction(name);
    assert.equal(response.status, 401, `${name} devrait exiger une connexion`);
    const body = (await response.json()) as { error?: string };
    assert.equal(body.error, 'Connexion requise');
  }
});

test('un compte lecteur ne peut pas lancer une fonction d’administration', async () => {
  const token = await tokenFor('lecteur@test.fr', 'lecteur');
  for (const name of adminFunctions) {
    const response = await callFunction(name, token);
    assert.equal(response.status, 403, `${name} devrait être réservée à l’administration`);
    const body = (await response.json()) as { error?: string };
    assert.equal(body.error, 'Réservé à l’administration');
  }
});

test('un administrateur franchit la garde', async () => {
  const token = await tokenFor('admin@test.fr', 'admin');
  const response = await callFunction('catalogStats', token);
  assert.notEqual(response.status, 401);
  assert.notEqual(response.status, 403);
});

test('les fonctions publiques restent accessibles sans session', async () => {
  const response = await callFunction('searchCatalog');
  assert.notEqual(response.status, 403);
  const body = (await response.json()) as { error?: string };
  assert.notEqual(body.error, 'Réservé à l’administration');
});
