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

test('le relais lié lit les commandes de son point relais, pas celles des autres', () => {
  const regle = (ENTITY_SCHEMAS as Record<string, { rls: { read: unknown } }>).Commande.rls.read;
  const relais = { id: 'r1', email: 'relais@test.fr', full_name: 'Relais', role: 'relais', data: { point_relais_id: 'relais-1' } };
  assert.equal(matches(regle, { ...commandeLibre, point_relais_id: 'relais-1' }, relais), true);
  assert.equal(matches(regle, { ...commandeLibre, point_relais_id: 'relais-2' }, relais), false);
  assert.equal(matches(regle, commandeLibre, voyageur), false);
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

function envWithDb(database: unknown, extra: Record<string, unknown> = {}): never {
  return { DB: database, APP_ORIGIN: 'http://localhost', ...extra } as never;
}

function env(extra: Record<string, unknown> = {}): never {
  return envWithDb(memoryD1(), extra);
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
  const environment = env({ ADMIN_EMAILS: 'admin-scan@test.fr' });
  const compteLecteur = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'lecteur-scan@test.fr', password: 'MotDePasse123!', role: 'lecteur' },
  });
  const compteVoyageur = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'voyageur-scan@test.fr', password: 'MotDePasse123!', role: 'voyageur' },
  });
  const compteAdmin = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'admin-scan@test.fr', password: 'MotDePasse123!', role: 'admin' },
  });
  assert.equal(compteLecteur.status, 200);
  assert.equal(compteVoyageur.status, 200);
  assert.equal(compteAdmin.status, 200);
  const cookieVoyageur = `bordero_session=${compteVoyageur.cookie}`;

  const mission = await appel(environment, '/api/entities/MissionVoyageur', {
    method: 'POST',
    cookie: `bordero_session=${compteAdmin.cookie}`,
    body: {
      livre: 'Livre Test Scanner',
      ville_destination: 'Lyon, France',
      mode_livraison: 'express',
      voyageur_email: 'voyageur-scan@test.fr',
      statut: 'acceptee',
    },
  });
  assert.equal(mission.status, 201);
  const missionId = String(mission.data.id);

  const voyageurId = String((compteVoyageur.data.user as Record<string, unknown>).id);
  const ticketUrl = `r2://private/${voyageurId}/ticket.png`;
  const creation = await appel(environment, '/api/functions/validerAchatVoyageur', {
    method: 'POST',
    cookie: cookieVoyageur,
    body: {
      mission_id: missionId,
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
  assert.equal(commande.livre_titre, 'Livre Test Scanner');
  assert.equal(commande.zone_nom, 'Lyon, France');
  assert.equal(commande.mission_id, missionId);
  const commandeId = String(commande.id);

  const missionRelue = await appel(environment, `/api/entities/MissionVoyageur/${missionId}`, {
    cookie: `bordero_session=${compteAdmin.cookie}`,
  });
  assert.equal(missionRelue.data.commande_id, commandeId);

  // Un lecteur ne peut pas créer de commande payée par cette fonction.
  const refus = await appel(environment, '/api/functions/validerAchatVoyageur', {
    method: 'POST',
    cookie: `bordero_session=${compteLecteur.cookie}`,
    body: {
      mission_id: missionId,
      code_barre_isbn: '9782070368228',
      ticket_caisse_url: ticketUrl,
      ticket_montant: 12.5,
    },
  });
  assert.equal(refus.status, 403);

  // La mission est déjà liée à la commande : le second scan la met à jour au
  // lieu de recréer une commande. L'écart est calculé côté serveur.
  const prixAdmin = await appel(environment, `/api/entities/Commande/${commandeId}`, {
    method: 'PATCH',
    cookie: `bordero_session=${compteAdmin.cookie}`,
    body: { prix_livre_neuf: 10 },
  });
  assert.equal(prixAdmin.status, 200);

  const reprise = await appel(environment, '/api/functions/validerAchatVoyageur', {
    method: 'POST',
    cookie: cookieVoyageur,
    body: {
      mission_id: missionId,
      code_barre_isbn: '9782070368229',
      ticket_caisse_url: ticketUrl,
      ticket_montant: 12.5,
      ecart_prix_ticket: 99,
      alerte_prix_livre: 'faux',
      statut: 'annulee',
    },
  });
  assert.equal(reprise.status, 200);
  const commandeReprise = reprise.data.commande as Record<string, unknown>;
  assert.equal(commandeReprise.id, commandeId);
  assert.equal(commandeReprise.statut, 'payee');
  assert.equal(commandeReprise.validation_admin, 'en_attente');
  assert.equal(commandeReprise.ticket_montant, 12.5);
  assert.equal(commandeReprise.ecart_prix_ticket, 2.5);
  assert.ok(String(commandeReprise.alerte_prix_livre).includes('2.50'));

  const listeApresReprise = await appel(environment, '/api/entities/Commande?limit=20', { cookie: cookieVoyageur });
  assert.equal((listeApresReprise.data as unknown as Array<Record<string, unknown>>).length, 1);

  // Mise à jour d'une commande déjà attribuée par commande_id (scan d'un code
  // colis) : l'écart et le statut restent décidés par le serveur.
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
  const prixAssignee = await appel(environment, `/api/entities/Commande/${id}`, {
    method: 'PATCH',
    cookie: `bordero_session=${compteAdmin.cookie}`,
    body: { prix_livre_neuf: 20 },
  });
  assert.equal(prixAssignee.status, 200);

  const miseAJour = await appel(environment, '/api/functions/validerAchatVoyageur', {
    method: 'POST',
    cookie: cookieVoyageur,
    body: {
      commande_id: id,
      code_barre_isbn: '9782070368228',
      ticket_caisse_url: `r2://private/${voyageurId}/ticket-2.png`,
      ticket_montant: 15,
      ecart_prix_ticket: 1.5,
      alerte_prix_livre: '',
      statut: 'en_preparation',
    },
  });
  assert.equal(miseAJour.status, 200);
  const commandeAssignee = miseAJour.data.commande as Record<string, unknown>;
  assert.equal(commandeAssignee.id, id);
  assert.equal(commandeAssignee.statut, 'payee');
  assert.equal(commandeAssignee.validation_admin, 'en_attente');
  assert.equal(commandeAssignee.ticket_montant, 15);
  assert.equal(commandeAssignee.ecart_prix_ticket, -5);
  assert.ok(String(commandeAssignee.alerte_prix_livre).includes('-5.00'));
});

test("l'API signale l'échec de liaison de la mission et supprime la commande créée", async () => {
  const base = memoryD1();
  let missionIdToFail = '';
  const database = {
    prepare(sql: string) {
      const stmt = base.prepare(sql);
      return {
        bind(...values: unknown[]) {
          const bound = stmt.bind(...values);
          if (!sql.startsWith('UPDATE entity_rows') || values[2] !== 'MissionVoyageur' || values[3] !== missionIdToFail) {
            return bound;
          }
          return {
            async first() {
              throw new Error('liaison mission interdite');
            },
            async all() {
              throw new Error('liaison mission interdite');
            },
            async run() {
              throw new Error('liaison mission interdite');
            },
          };
        },
      };
    },
  };
  const environment = envWithDb(database, { ADMIN_EMAILS: 'admin-liaison@test.fr' });
  const compteAdmin = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'admin-liaison@test.fr', password: 'MotDePasse123!', role: 'admin' },
  });
  const compteVoyageur = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'voyageur-liaison@test.fr', password: 'MotDePasse123!', role: 'voyageur' },
  });
  assert.equal(compteAdmin.status, 200);
  assert.equal(compteVoyageur.status, 200);
  const cookieAdmin = `bordero_session=${compteAdmin.cookie}`;

  const mission = await appel(environment, '/api/entities/MissionVoyageur', {
    method: 'POST',
    cookie: cookieAdmin,
    body: {
      livre: 'Livre Test Liaison',
      ville_destination: 'Lyon, France',
      mode_livraison: 'express',
      voyageur_email: 'voyageur-liaison@test.fr',
      statut: 'acceptee',
    },
  });
  assert.equal(mission.status, 201);
  const missionId = String(mission.data.id);
  missionIdToFail = missionId;
  const voyageurId = String((compteVoyageur.data.user as Record<string, unknown>).id);

  const echec = await appel(environment, '/api/functions/validerAchatVoyageur', {
    method: 'POST',
    cookie: `bordero_session=${compteVoyageur.cookie}`,
    body: {
      mission_id: missionId,
      code_barre_isbn: '9782070368228',
      ticket_caisse_url: `r2://private/${voyageurId}/ticket.png`,
      ticket_montant: 12.5,
    },
  });
  assert.equal(echec.status, 500);
  const message = String(echec.data.error ?? '');
  assert.ok(message.includes('La mission n\'a pas pu être liée'));
  assert.ok(message.includes('liaison mission interdite'));
  assert.ok(message.includes('supprimée'));

  const commandes = await appel(environment, '/api/entities/Commande?limit=20', { cookie: cookieAdmin });
  assert.deepEqual(commandes.data, []);
  const missionRelue = await appel(environment, `/api/entities/MissionVoyageur/${missionId}`, { cookie: cookieAdmin });
  assert.equal(missionRelue.data.commande_id, undefined);
});
