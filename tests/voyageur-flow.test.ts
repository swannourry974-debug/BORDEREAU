// Parcours Voyageur de bout en bout sur le serveur local (Worker + D1 en mémoire) :
// acceptation sans vol validé, scan ISBN + vol, décision admin, e-mail lecteur, scan relais.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DB } from '../server/db.ts';
import worker from '../server/index.ts';
import { hashSecurity, makeToken } from '../base44/shared/borderoSecurity.ts';
import { memoryD1 } from './memory-db.ts';

const APP_ID = 'app-test-voyageur';

function isbn13(prefix12: string): string {
  const sum = [...prefix12].reduce((total, char, index) => total + Number(char) * (index % 2 === 0 ? 1 : 3), 0);
  return `${prefix12}${(10 - (sum % 10)) % 10}`;
}

const ISBN = isbn13('978207036002');
const WRONG_ISBN = isbn13('978014044913');

function demain(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dans7Jours(): string {
  return new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
}

async function appel(
  environment: never,
  path: string,
  options: { method?: string; body?: unknown; cookie?: string } = {},
): Promise<{ status: number; data: any; cookie: string | null }> {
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
  let data: any = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  const cookie = (response.headers.getSetCookie?.() ?? [])
    .map((value) => value.match(/bordero_session=([^;]*)/)?.[1])
    .find((value) => value && value.length > 5) ?? null;
  return { status: response.status, data, cookie };
}

async function signup(environment: never, email: string, role: string): Promise<string> {
  const response = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email, password: 'MotDePasse123!', role, full_name: role },
  });
  assert.equal(response.status, 200, `signup ${email}: ${JSON.stringify(response.data)}`);
  return `bordero_session=${response.cookie}`;
}

test('parcours voyageur complet : acceptation, validation, décision admin, email lecteur, scan relais', async () => {
  const d1 = memoryD1();
  const database = new DB(d1 as never);
  const environment = {
    DB: d1,
    APP_ORIGIN: 'http://localhost',
    ADMIN_EMAILS: 'admin@test.fr',
    ALLOW_SIGNUP: 'true',
    BASE44_APP_ID: APP_ID,
    RESEND_API_KEY: '',
  } as never;

  const admin = await signup(environment, 'admin@test.fr', 'admin');
  const voyageur = await signup(environment, 'voyageur@test.fr', 'voyageur');
  const lecteur = await signup(environment, 'lecteur@test.fr', 'lecteur');
  const relais = await signup(environment, 'relais@test.fr', 'relais');

  // Données de départ : point relais validé, visuel Bordero, commande payée, annonce.
  const visuel = await appel(environment, '/api/entities/VisuelBordero', {
    method: 'POST', cookie: admin,
    body: { serie: 'TST', taille: 'S', image_url: 'https://exemple.test/visuel.png', actif: true },
  });
  assert.equal(visuel.status, 201, JSON.stringify(visuel.data));

  const pointRelais = await appel(environment, '/api/entities/PointRelais', {
    method: 'POST', cookie: admin,
    body: {
      nom: 'Relais Test', adresse: '1 rue du Test', ville: 'Paris', pays_code: 'FR', pays_nom: 'France',
      type_commerce: 'Boulangerie', gerant_email: 'relais@test.fr', telephone: '+33100000000',
      horaires: 'Lun-Sam 9h-19h', validation_admin: 'valide', actif: true, stock_actuel: 0,
    },
  });
  assert.equal(pointRelais.status, 201, JSON.stringify(pointRelais.data));
  const relaisId = String(pointRelais.data.id);

  const commande = await appel(environment, '/api/entities/Commande', {
    method: 'POST', cookie: admin,
    body: {
      lecteur_email: 'lecteur@test.fr', livre_titre: 'Le Livre Test', livre_auteur: 'Auteur Test',
      livre_type: 'Poche', zone_nom: 'Maroc', zone_id: 'maghreb', mode_livraison: 'express',
      statut: 'payee', code_barre_isbn: ISBN, point_relais_id: relaisId, point_relais_nom: 'Relais Test',
      prix_livre_neuf: 0, part_voyageur: 12, suivi_facturation_mode: 'email', suivi_active: true,
    },
  });
  assert.equal(commande.status, 201, JSON.stringify(commande.data));
  const commandeId = String(commande.data.id);

  const annonce = await appel(environment, '/api/entities/MissionVoyageur', {
    method: 'POST', cookie: admin,
    body: {
      commande_id: commandeId, mode_livraison: 'express', livre: 'Le Livre Test', auteur: 'Auteur Test',
      type: 'Poche', poids: '200g', ville_destination: 'Casablanca', zone_id: 'maghreb',
      point_relais_id: relaisId, point_relais_nom: 'Relais Test', date_limite: dans7Jours(),
      annonce_expire_at: dans7Jours(), statut: 'disponible', commission: 12, annonce_anonyme: true,
    },
  });
  assert.equal(annonce.status, 201, JSON.stringify(annonce.data));
  const missionId = String(annonce.data.id);

  const outboxCount = async (to?: string) => {
    const rows = to
      ? await database.all<any>('SELECT * FROM outbox WHERE to_email = ?', to)
      : await database.all<any>('SELECT * FROM outbox');
    return rows;
  };

  // 1. Acceptation sans vol validé. Commission et rang falsifiés par le client : ignorés.
  const acceptation = await appel(environment, '/api/functions/accepterMissionAnnonce', {
    method: 'POST', cookie: voyageur, body: { mission_id: missionId, numero_ordre: 10, commission: 9999 },
  });
  assert.equal(acceptation.status, 200, JSON.stringify(acceptation.data));
  assert.equal(acceptation.data.mission.statut, 'acceptee');
  assert.equal(acceptation.data.mission.voyageur_email, 'voyageur@test.fr');
  assert.equal(Number(acceptation.data.mission.commission), 12, 'commission calculée par le serveur');
  assert.equal(acceptation.data.mission.numero_ordre, 1, 'rang calculé par le serveur');
  assert.ok(new Date(acceptation.data.mission.reservation_expire_at).getTime() > Date.now());

  const falsification = await appel(environment, `/api/entities/MissionVoyageur/${missionId}`, {
    method: 'PATCH', cookie: voyageur, body: { commission: 9999, numero_ordre: 10 },
  });
  assert.equal(falsification.status, 403, JSON.stringify(falsification.data));
  const missionApresFalsification = await appel(environment, `/api/entities/MissionVoyageur/${missionId}`, { cookie: admin });
  assert.equal(Number(missionApresFalsification.data.commission), 12, 'le voyageur ne peut pas modifier sa commission');

  const commandeApresAcceptation = await appel(environment, `/api/entities/Commande/${commandeId}`, { cookie: admin });
  assert.equal(commandeApresAcceptation.data.statut, 'payee', 'la commande ne bouge pas à l’acceptation');
  assert.equal((await outboxCount('lecteur@test.fr')).length, 0, 'aucun e-mail lecteur à l’acceptation');

  // 2. Validation : ISBN invalide, mauvais ISBN, puis bon ISBN + vol.
  const mauvais = await appel(environment, '/api/functions/validerMissionsVoyageur', {
    method: 'POST', cookie: voyageur,
    body: {
      action: 'soumettre', mission_ids: [missionId], isbn_par_mission: { [missionId]: WRONG_ISBN },
      vol: { depart_ville: 'Paris', arrivee_ville: 'Casablanca', date_vol: demain(), confirmation_vol_url: 'https://exemple.test/billet.pdf' },
    },
  });
  assert.equal(mauvais.status, 409, JSON.stringify(mauvais.data));

  const invalide = await appel(environment, '/api/functions/validerMissionsVoyageur', {
    method: 'POST', cookie: voyageur,
    body: {
      action: 'soumettre', mission_ids: [missionId], isbn_par_mission: { [missionId]: '123' },
      vol: { depart_ville: 'Paris', arrivee_ville: 'Casablanca', date_vol: demain(), confirmation_vol_url: 'https://exemple.test/billet.pdf' },
    },
  });
  assert.equal(invalide.status, 400, JSON.stringify(invalide.data));

  const soumission = await appel(environment, '/api/functions/validerMissionsVoyageur', {
    method: 'POST', cookie: voyageur,
    body: {
      action: 'soumettre', mission_ids: [missionId], isbn_par_mission: { [missionId]: ISBN },
      vol: {
        depart_ville: 'Paris', arrivee_ville: 'Casablanca', date_vol: demain(), numero_vol: 'AF038',
        passager: 'Voyageur Test', confirmation_vol_url: 'https://exemple.test/billet.pdf', confirmation_vol_nom: 'billet.pdf',
      },
    },
  });
  assert.equal(soumission.status, 200, JSON.stringify(soumission.data));
  assert.equal(soumission.data.voyage.validation_admin, 'en_attente');
  assert.equal(soumission.data.missions[0].statut, 'acceptee');
  assert.equal(soumission.data.missions[0].isbn_verifie, ISBN);
  assert.equal(soumission.data.missions[0].voyage_id, soumission.data.voyage.id);
  assert.ok(soumission.data.missions[0].validation_soumise_at);
  assert.equal((await outboxCount('lecteur@test.fr')).length, 0, 'aucun e-mail lecteur avant la décision admin');
  const voyageId = String(soumission.data.voyage.id);

  // 3. Décision admin : validation.
  const decision = await appel(environment, '/api/functions/validerMissionsVoyageur', {
    method: 'POST', cookie: admin,
    body: { action: 'decision', voyage_id: voyageId, decision: 'valide', note: 'OK' },
  });
  assert.equal(decision.status, 200, JSON.stringify(decision.data));
  assert.equal(decision.data.voyage.validation_admin, 'valide');
  assert.equal(decision.data.voyage.actif, true);
  assert.equal(decision.data.engaged, 1);

  const missionEngagee = await appel(environment, `/api/entities/MissionVoyageur/${missionId}`, { cookie: admin });
  assert.equal(missionEngagee.data.statut, 'engagee');
  assert.equal(missionEngagee.data.isbn_verifie, ISBN);
  assert.ok(missionEngagee.data.lecteur_notifie_at);

  const commandeValidee = await appel(environment, `/api/entities/Commande/${commandeId}`, { cookie: admin });
  assert.equal(commandeValidee.data.statut, 'en_preparation');
  assert.equal(commandeValidee.data.voyageur_email, 'voyageur@test.fr');
  assert.equal(commandeValidee.data.mission_id, missionId);

  // Le scan d'achat (ticket + ISBN) ne doit pas rétrograder la commande prise en charge.
  const voyageurRow = await database.first<any>('SELECT id FROM users WHERE email = ?', 'voyageur@test.fr');
  const achat = await appel(environment, '/api/functions/validerAchatVoyageur', {
    method: 'POST', cookie: voyageur,
    body: {
      mission_id: missionId, code_barre_isbn: ISBN,
      ticket_caisse_url: `r2://private/${voyageurRow.id}/ticket.jpg`, ticket_montant: 10,
    },
  });
  assert.equal(achat.status, 200, JSON.stringify(achat.data));
  assert.equal(achat.data.commande.statut, 'en_preparation');

  const wallet = await database.first<any>('SELECT doc FROM entity_rows WHERE entity = ? AND id = ?', 'VoyageurWallet', (await database.first<any>('SELECT id FROM entity_rows WHERE entity = ?', 'VoyageurWallet')).id);
  const walletDoc = JSON.parse(wallet.doc);
  assert.equal(Number(walletDoc.gains_previsionnels), 12);
  assert.equal(Number(walletDoc.livres_actifs), 1);

  // 4. E-mail lecteur : un seul message de prise en charge, et pas de doublon via le suivi générique.
  const mailsLecteur = await outboxCount('lecteur@test.fr');
  assert.equal(mailsLecteur.length, 1, JSON.stringify(mailsLecteur.map((m) => m.subject)));
  assert.match(mailsLecteur[0].subject, /Votre livre est pris en charge/);
  assert.match(mailsLecteur[0].body, /Le Livre Test/);
  assert.match(mailsLecteur[0].body, /Paris → Casablanca/);

  const suivi = await appel(environment, '/api/functions/notifierSuiviCommande', {
    method: 'POST', cookie: admin,
    body: {
      data: { ...commandeValidee.data, statut: 'en_preparation' },
      old_data: { ...commandeValidee.data, statut: 'payee' },
    },
  });
  assert.equal(suivi.status, 200, JSON.stringify(suivi.data));
  assert.equal(suivi.data.skipped, true);
  assert.equal((await outboxCount('lecteur@test.fr')).length, 1, 'pas de second e-mail pour en_preparation');

  // 5. Code sécurisé prêt : le scan relais échoue tant que le voyageur n'a pas déclaré le départ.
  const hash = await hashSecurity(commandeId, 'lecteur@test.fr', 'S', APP_ID);
  const token = makeToken({ ID_Commande: commandeId, ID_Lecteur: 'lecteur@test.fr', Format_Livre: 'S', Hash_Securite: hash });
  const securisation = await appel(environment, `/api/entities/Commande/${commandeId}`, {
    method: 'PATCH', cookie: admin,
    body: { hash_securite: hash, qr_code_token: token, visuel_bordero_id: String(visuel.data.id) },
  });
  assert.equal(securisation.status, 200, JSON.stringify(securisation.data));

  const scanAvantDepart = await appel(environment, '/api/functions/validerRetraitBordero', {
    method: 'POST', cookie: relais, body: { token },
  });
  assert.equal(scanAvantDepart.status, 400, JSON.stringify(scanAvantDepart.data));
  assert.equal(scanAvantDepart.data.valide, false);
  assert.match(String(scanAvantDepart.data.raison), /Statut de commande non éligible/);

  // Étape de départ : le voyageur déclare son départ, la commande et la mission passent en transit.
  const depart = await appel(environment, '/api/functions/validerMissionsVoyageur', {
    method: 'POST', cookie: voyageur, body: { action: 'depart', mission_ids: [missionId] },
  });
  assert.equal(depart.status, 200, JSON.stringify(depart.data));
  assert.equal(depart.data.missions[0].statut, 'en_transit');
  assert.ok(depart.data.missions[0].depart_at);

  const commandeEnTransit = await appel(environment, `/api/entities/Commande/${commandeId}`, { cookie: admin });
  assert.equal(commandeEnTransit.data.statut, 'en_transit');

  const scanRelais = await appel(environment, '/api/functions/validerRetraitBordero', {
    method: 'POST', cookie: relais, body: { token },
  });
  assert.equal(scanRelais.status, 200, JSON.stringify(scanRelais.data));
  assert.equal(scanRelais.data.valide, true);
  assert.equal(scanRelais.data.action, 'reception_relais');
  assert.equal(scanRelais.data.commande.statut, 'au_relais');

  const missionDeposee = await appel(environment, `/api/entities/MissionVoyageur/${missionId}`, { cookie: admin });
  assert.equal(missionDeposee.data.statut, 'deposee_relais');
  assert.ok(missionDeposee.data.deposee_relais_at);
  assert.equal(missionDeposee.data.isbn_verifie, ISBN);

  const walletApresDepot = JSON.parse((await database.first<any>('SELECT doc FROM entity_rows WHERE entity = ?', 'VoyageurWallet')).doc);
  assert.equal(Number(walletApresDepot.solde_disponible), 12);
  assert.equal(Number(walletApresDepot.gains_previsionnels), 0);

  const relaisApres = await appel(environment, `/api/entities/PointRelais/${relaisId}`, { cookie: admin });
  assert.equal(Number(relaisApres.data.stock_actuel), 1);

  // 6. Ce que l'écran AdminValidationVoyageurs lit pour afficher les ISBN vérifiés.
  const missionsAdmin = await appel(environment, '/api/entities/MissionVoyageur?limit=100', { cookie: admin });
  assert.equal(missionsAdmin.status, 200);
  const missionAdmin = (missionsAdmin.data as any[]).find((m) => m.id === missionId);
  assert.ok(missionAdmin);
  assert.equal(missionAdmin.voyage_id, voyageId);
  assert.equal(missionAdmin.isbn_verifie, ISBN);
});
