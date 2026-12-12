// Un voyageur ne prend pas une commande et ne change pas son statut depuis le
// navigateur : l'affectation vient des missions, le statut des fonctions serveur.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guardWrite } from '../server/policies.ts';
import { matches } from '../server/rls.ts';
import { ENTITY_SCHEMAS } from '../server/generated/entities.ts';
import worker from '../server/index.ts';
import { memoryD1 } from './memory-db.ts';

const lecteur = { id: 'u1', email: 'lecteur@test.fr', full_name: 'Lecteur', role: 'lecteur', data: {} };
const voyageur = { id: 'v1', email: 'voyageur@test.fr', full_name: 'Voyageur', role: 'voyageur', data: {} };
const admin = { id: 'a1', email: 'admin@test.fr', full_name: 'Admin', role: 'admin', data: {} };

const commandeLibre = {
  id: 'c1',
  lecteur_email: 'lecteur@test.fr',
  mode_livraison: 'express',
  statut: 'en_attente_paiement',
};

test("la règle RLS du relais ne s'ouvre pas quand l'identifiant du compte est vide", () => {
  const regle = (ENTITY_SCHEMAS as Record<string, { rls: { update: unknown } }>).Commande.rls.update;
  assert.equal(matches(regle, commandeLibre, voyageur), false);
  assert.equal(matches(regle, commandeLibre, lecteur), false);
});

test('la règle RLS laisse le voyageur affecté lire et modifier sa commande', () => {
  const regle = (ENTITY_SCHEMAS as Record<string, { rls: { update: unknown } }>).Commande.rls.update;
  assert.equal(matches(regle, { ...commandeLibre, voyageur_email: 'voyageur@test.fr' }, voyageur), true);
});

test("un voyageur ne s'attribue pas une commande libre", () => {
  const out = guardWrite('Commande', voyageur, { voyageur_email: voyageur.email }, 'update', { current: commandeLibre });
  assert.deepEqual(out.blocked, ['voyageur_email']);
  assert.equal(out.patch.voyageur_email, undefined);
});

test("un voyageur ne change pas le statut d'une commande libre", () => {
  const out = guardWrite('Commande', voyageur, { statut: 'livree' }, 'update', { current: commandeLibre });
  assert.deepEqual(out.blocked, ['statut']);
  assert.equal(out.patch.statut, undefined);
});

test("l'attribution et le statut ensemble sont refusés", () => {
  const out = guardWrite(
    'Commande',
    voyageur,
    { voyageur_email: voyageur.email, statut: 'livree', notes: 'pris' },
    'update',
    { current: commandeLibre },
  );
  assert.deepEqual(out.blocked.sort(), ['statut', 'voyageur_email']);
  assert.deepEqual(out.patch, { notes: 'pris' });
});

test('un relais ne se rattache pas une commande', () => {
  const out = guardWrite('Commande', lecteur, { point_relais_id: 'relais-1', mission_id: 'm1' }, 'update', {
    current: commandeLibre,
  });
  assert.deepEqual(out.blocked.sort(), ['mission_id', 'point_relais_id']);
});

test('renvoyer la valeur déjà en place reste accepté', () => {
  const current = { ...commandeLibre, voyageur_email: 'voyageur@test.fr', statut: 'en_transit' };
  const out = guardWrite('Commande', voyageur, { voyageur_email: 'voyageur@test.fr', statut: 'en_transit' }, 'update', {
    current,
  });
  assert.deepEqual(out.blocked, []);
});

test("l'achat express validé en boutique par le voyageur affecté reste permis", () => {
  const current = { ...commandeLibre, voyageur_email: 'voyageur@test.fr' };
  const out = guardWrite('Commande', voyageur, { statut: 'payee' }, 'update', { current });
  assert.deepEqual(out.blocked, []);
  assert.equal(out.patch.statut, 'payee');
});

test("l'administration et le serveur gardent la main", () => {
  assert.deepEqual(guardWrite('Commande', admin, { statut: 'livree' }, 'update', { current: commandeLibre }).blocked, []);
  assert.deepEqual(
    guardWrite('Commande', null, { voyageur_email: 'x@test.fr', statut: 'livree' }, 'update', { current: commandeLibre, service: true }).blocked,
    [],
  );
});

// --- Vérification par l'API ------------------------------------------------

function env(): never {
  return { DB: memoryD1(), APP_ORIGIN: 'http://localhost' } as never;
}

async function appel(
  environment: never,
  path: string,
  options: { method?: string; body?: unknown; cookie?: string } = {},
): Promise<{ status: number; data: Record<string, unknown>; cookie: string | null }> {
  const headers: Record<string, string> = { Origin: 'http://localhost' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.cookie) headers.Cookie = options.cookie;
  const response = await worker.fetch(
    new Request(`http://localhost${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
    environment,
  );
  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    data = { raw: text };
  }
  const cookie = (response.headers.getSetCookie?.() ?? [])
    .map((value) => value.match(/bordero_session=([^;]*)/)?.[1])
    .find((value) => value && value.length > 5) ?? null;
  return { status: response.status, data, cookie };
}

test("l'API refuse le voyageur qui prend une commande express et la marque livrée", async () => {
  const environment = env();
  const compteLecteur = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'lecteur@test.fr', password: 'MotDePasse123!', role: 'lecteur' },
  });
  const compteVoyageur = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'voyageur@test.fr', password: 'MotDePasse123!', role: 'voyageur' },
  });
  assert.equal(compteLecteur.status, 200);
  assert.equal(compteVoyageur.status, 200);

  const creation = await appel(environment, '/api/entities/Commande', {
    method: 'POST',
    cookie: `bordero_session=${compteLecteur.cookie}`,
    body: { lecteur_email: 'lecteur@test.fr', livre_titre: 'Livre de test', zone_nom: 'France', mode_livraison: 'express' },
  });
  assert.equal(creation.status, 201);
  const id = String(creation.data.id);

  const prise = await appel(environment, `/api/entities/Commande/${id}`, {
    method: 'PATCH',
    cookie: `bordero_session=${compteVoyageur.cookie}`,
    body: { voyageur_email: 'voyageur@test.fr', statut: 'livree' },
  });
  assert.equal(prise.status, 403);

  const relu = await appel(environment, '/api/entities/Commande?limit=10', {
    cookie: `bordero_session=${compteLecteur.cookie}`,
  });
  const commande = (relu.data as unknown as Array<Record<string, unknown>>).find((row) => row.id === id);
  assert.ok(commande);
  assert.equal(commande.statut, 'en_attente_paiement');
  assert.equal(commande.voyageur_email, undefined);
});
