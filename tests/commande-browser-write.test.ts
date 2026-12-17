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

test("l'API refuse les champs financiers d'une commande créée par un lecteur", async () => {
  const environment = env();
  const compte = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'lecteur-finance@test.fr', password: 'MotDePasse123!', role: 'lecteur' },
  });
  assert.equal(compte.status, 200);
  const cookie = `bordero_session=${compte.cookie}`;

  const champsFinanciers = {
    montant_paye: 0.01,
    frais_port_ref: 0,
    frais_bordereau: 0,
    prix_livre_neuf: 0,
    prix_livre_a_rembourser: true,
    part_voyageur: 999,
    part_relais: 999,
    part_admin: 0,
    economie_realisee: 5000,
    montant_reduction_collecte: 50,
    ticket_montant: 0,
    ecart_prix_ticket: 0,
    remboursement_livre_libere: false,
  };

  const creation = await appel(environment, '/api/entities/Commande', {
    method: 'POST',
    cookie,
    body: {
      lecteur_email: 'lecteur-finance@test.fr',
      livre_titre: 'Livre de test',
      zone_nom: 'France',
      mode_livraison: 'express',
      statut: 'payee',
      ...champsFinanciers,
    },
  });
  assert.equal(creation.status, 403);
  const message = String(creation.data.error ?? '');
  for (const field of Object.keys(champsFinanciers)) {
    assert.ok(message.includes(field), `${field} devrait être refusé`);
  }

  const lot = await appel(environment, '/api/entities/Commande', {
    method: 'POST',
    cookie,
    body: [{
      lecteur_email: 'lecteur-finance@test.fr',
      livre_titre: 'Livre en lot',
      zone_nom: 'France',
      mode_livraison: 'express',
      montant_paye: 12,
    }],
  });
  assert.equal(lot.status, 403);

  const relu = await appel(environment, '/api/entities/Commande?limit=10', { cookie });
  assert.deepEqual(relu.data, []);

  const valide = await appel(environment, '/api/entities/Commande', {
    method: 'POST',
    cookie,
    body: {
      lecteur_email: 'lecteur-finance@test.fr',
      livre_titre: 'Livre sans montant',
      zone_nom: 'France',
      mode_livraison: 'express',
    },
  });
  assert.equal(valide.status, 201);
  assert.equal(valide.data.statut, 'en_attente_paiement');
  assert.equal(valide.data.montant_paye, undefined);
});

test("l'API accepte le payload de PanierCheckout sans 403", async () => {
  const environment = env();
  const compte = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'lecteur-panier@test.fr', password: 'MotDePasse123!', role: 'lecteur' },
  });
  assert.equal(compte.status, 200);
  const cookie = `bordero_session=${compte.cookie}`;

  const payload = [
    {
      lecteur_email: 'lecteur-panier@test.fr',
      livre_titre: 'Livre Test Panier',
      livre_auteur: 'Auteur Test',
      livre_type: 'Poche',
      zone_id: 'europe',
      zone_nom: 'Paris, France',
      point_relais_id: 'relais-test-1',
      point_relais_nom: 'Relais Test',
      mode_livraison: 'express',
      collecte_batch_statut: undefined,
      campagne_promo_id: '',
      code_promo_collecte: '',
      suivi_facturation_mode: 'application',
      suivi_active: true,
      facture_reference: 'BORD-2026-343',
      facture_emise_le: '2026-12-17T20:17:08.557Z',
    },
    {
      lecteur_email: 'lecteur-panier@test.fr',
      livre_titre: 'Livre Test Collecte',
      livre_auteur: 'Auteur Test',
      livre_type: 'Broché',
      zone_id: 'europe',
      zone_nom: 'Lyon, France',
      point_relais_id: 'relais-test-1',
      point_relais_nom: 'Relais Test',
      mode_livraison: 'collectif',
      collecte_batch_statut: 'en_attente_40',
      campagne_promo_id: 'promo-1',
      code_promo_collecte: 'PROMO10',
      suivi_facturation_mode: 'email',
      suivi_active: true,
      facture_reference: 'BORD-2026-344',
      facture_emise_le: '2026-12-17T20:17:08.557Z',
    },
  ];

  const creation = await appel(environment, '/api/entities/Commande/bulk', {
    method: 'POST',
    cookie,
    body: payload,
  });
  assert.equal(creation.status, 201);
  const commandes = creation.data as unknown as Array<Record<string, unknown>>;
  assert.equal(commandes.length, 2);
  for (const commande of commandes) {
    assert.equal(commande.statut, 'en_attente_paiement');
    assert.equal(commande.montant_paye, undefined);
    assert.equal(commande.code_secret, undefined);
  }
  assert.equal(commandes[0].point_relais_id, 'relais-test-1');
  assert.equal(commandes[0].facture_reference, 'BORD-2026-343');
  assert.equal(commandes[1].mode_livraison, 'collectif');
  assert.equal(commandes[1].collecte_batch_statut, 'en_attente_40');
  assert.equal(commandes[1].campagne_promo_id, 'promo-1');
  assert.equal(commandes[1].code_promo_collecte, 'PROMO10');
});

test("l'API accepte le payload de BookValidation sans 403", async () => {
  const environment = env();
  const compte = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'lecteur-book@test.fr', password: 'MotDePasse123!', role: 'lecteur' },
  });
  assert.equal(compte.status, 200);

  const creation = await appel(environment, '/api/entities/Commande', {
    method: 'POST',
    cookie: `bordero_session=${compte.cookie}`,
    body: {
      lecteur_email: 'lecteur-book@test.fr',
      livre_titre: 'Livre Test BookValidation',
      livre_auteur: 'Auteur Test',
      livre_type: 'Poche',
      code_barre_isbn: '9780000000002',
      mode_livraison: 'express',
      suivi_facturation_mode: 'application',
      suivi_active: true,
      facture_reference: 'BORD-2026-666',
      facture_emise_le: '2026-12-17T20:18:00.000Z',
      zone_nom: 'Europe',
      zone_id: 'europe',
      notes: 'Prix achat: 12€ · Format: Poche · Poids: ~200g · Condition: neuf · Code: 666',
    },
  });
  assert.equal(creation.status, 201);
  assert.equal(creation.data.statut, 'en_attente_paiement');
  assert.equal(creation.data.montant_paye, undefined);
  assert.equal(creation.data.code_secret, undefined);
  assert.equal(creation.data.zone_nom, 'Europe');
  assert.equal(creation.data.facture_reference, 'BORD-2026-666');
  assert.equal(creation.data.validation_admin, 'en_attente');
});

test("l'API accepte les payloads de ScanValidation sans 403", async () => {
  const environment = env();
  const compteLecteur = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'lecteur-scan@test.fr', password: 'MotDePasse123!', role: 'lecteur' },
  });
  const compteVoyageur = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'voyageur-scan@test.fr', password: 'MotDePasse123!', role: 'voyageur' },
  });
  assert.equal(compteLecteur.status, 200);
  assert.equal(compteVoyageur.status, 200);
  const cookieVoyageur = `bordero_session=${compteVoyageur.cookie}`;

  const voyageurId = String((compteVoyageur.data.user as Record<string, unknown>).id);
  const ticketUrl = `r2://private/${voyageurId}/ticket.png`;
  const creation = await appel(environment, '/api/functions/validerAchatVoyageur', {
    method: 'POST',
    cookie: cookieVoyageur,
    body: {
      livre_titre: 'Livre Test Scanner',
      lecteur_email: 'lecteur-scan@test.fr',
      zone_nom: 'Lyon, France',
      code_barre_isbn: '9782070368228',
      ticket_caisse_url: ticketUrl,
      ticket_montant: 12.5,
    },
  });
  assert.equal(creation.status, 201);
  const commande = creation.data.commande as Record<string, unknown>;
  assert.ok(commande);
  assert.equal(commande.statut, 'payee');
  assert.equal(commande.validation_admin, 'en_attente');
  assert.equal(commande.ticket_montant, 12.5);
  assert.equal(commande.ticket_caisse_url, ticketUrl);
  assert.equal(commande.scan_valide_par_voyageur, true);
  assert.equal(commande.voyageur_email, 'voyageur-scan@test.fr');

  // Un lecteur ne peut pas créer de commande payée par cette fonction.
  const refus = await appel(environment, '/api/functions/validerAchatVoyageur', {
    method: 'POST',
    cookie: `bordero_session=${compteLecteur.cookie}`,
    body: {
      livre_titre: 'Livre Test Scanner',
      lecteur_email: 'lecteur-scan@test.fr',
      zone_nom: 'Lyon, France',
      code_barre_isbn: '9782070368228',
      ticket_caisse_url: ticketUrl,
      ticket_montant: 12.5,
    },
  });
  assert.equal(refus.status, 403);

  // Mise à jour d'une commande déjà attribuée : le ticket est accepté et la
  // validation repasse en attente côté serveur.
  const assignee = await appel(environment, '/api/entities/Commande', {
    method: 'POST',
    cookie: `bordero_session=${compteLecteur.cookie}`,
    body: {
      lecteur_email: 'lecteur-scan@test.fr',
      livre_titre: 'Livre Test Scanner assigné',
      zone_nom: 'Lyon, France',
      mode_livraison: 'express',
      voyageur_email: 'voyageur-scan@test.fr',
    },
  });
  assert.equal(assignee.status, 201);
  const id = String(assignee.data.id);

  const miseAJour = await appel(environment, `/api/entities/Commande/${id}`, {
    method: 'PATCH',
    cookie: cookieVoyageur,
    body: {
      code_barre_isbn: '9782070368228',
      ticket_caisse_url: 'r2://private/voyageur/ticket-2.png',
      ticket_montant: 12.5,
      ecart_prix_ticket: 1.5,
      alerte_prix_livre: '',
      scan_valide_par_voyageur: true,
      voyageur_email: 'voyageur-scan@test.fr',
      statut: 'payee',
    },
  });
  assert.equal(miseAJour.status, 200);
  assert.equal(miseAJour.data.statut, 'payee');
  assert.equal(miseAJour.data.validation_admin, 'en_attente');
  assert.equal(miseAJour.data.ticket_montant, 12.5);
  assert.equal(miseAJour.data.ecart_prix_ticket, 1.5);
});
