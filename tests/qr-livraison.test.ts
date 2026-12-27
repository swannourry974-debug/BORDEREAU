// QR libre de remise : générateur PNG, route publique /api/qr, protection des
// champs QR/visuel et présence du QR dans l'e-mail d'arrivée au relais.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DB } from '../server/db.ts';
import worker from '../server/index.ts';
import { guardWrite } from '../server/policies.ts';
import { renderMailHtml } from '../server/mail.ts';
import { decodeQrQuery, parseQrLibre, qrImagePath, qrLibreValue, qrPngBytes, MAX_QR_TEXT } from '../base44/shared/qr.ts';
import { memoryD1 } from './memory-db.ts';

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function isPng(bytes: Uint8Array): boolean {
  return PNG_SIGNATURE.every((value, index) => bytes[index] === value);
}

test('le QR libre porte la référence de commande et reste unique malgré un texte partagé', () => {
  const text = 'Retrait Lyon — Jean Dupont';
  const first = qrLibreValue('cmd-a', text);
  const second = qrLibreValue('cmd-b', text);
  assert.notEqual(first, second, 'deux commandes = deux QR distincts');
  assert.deepEqual(parseQrLibre(first), { commandeId: 'cmd-a', texte: text });
  assert.deepEqual(parseQrLibre(second), { commandeId: 'cmd-b', texte: text });
  assert.equal(parseQrLibre(text), null, 'un texte seul n’est pas un QR de commande');
  assert.equal(qrLibreValue('', text), text);
  assert.equal(qrLibreValue('cmd-a', ''), '');
  assert.ok(first.length <= MAX_QR_TEXT);
});

test('le QR est un PNG carré déterministe et le texte se relit depuis l’URL', () => {
  const text = 'Retrait relais Lyon — Jean Dupont · casier 12';
  const first = qrPngBytes(text);
  const second = qrPngBytes(text);
  const other = qrPngBytes('Autre texte');
  assert.ok(isPng(first), 'signature PNG');
  assert.deepEqual([...first], [...second], 'même texte = même image');
  assert.notDeepEqual([...first], [...other], 'textes différents = images différentes');

  const view = new DataView(first.buffer, first.byteOffset, first.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  assert.equal(width, height, 'image carrée');
  assert.ok(width >= 100 && width <= 400, `taille raisonnable (${width})`);

  const query = qrImagePath(text).split('d=')[1];
  assert.equal(decodeQrQuery(query), text);
  assert.equal(decodeQrQuery('!!!'), '');
  assert.throws(() => qrPngBytes(''));
  assert.throws(() => qrPngBytes('x'.repeat(MAX_QR_TEXT + 1)));
  const long = qrPngBytes(qrLibreValue('cmd-a', 'é'.repeat(180)));
  assert.ok(isPng(long), 'texte long accentué accepté');
});

test('seul un lien /api/qr devient une image dans l’e-mail HTML', () => {
  const html = renderMailHtml('Texte libre\n[QR_IMAGE] https://exemple.test/piege');
  assert.ok(!html.includes('<img'), 'aucune image pour une autre URL');
  assert.ok(html.includes('[QR_IMAGE] https://exemple.test/piege'), 'texte conservé');
});

async function appel(
  environment: never,
  path: string,
  options: { method?: string; body?: unknown; cookie?: string } = {},
): Promise<{ status: number; data: any; cookie: string | null; contentType: string }> {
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
  return { status: response.status, data, cookie, contentType: response.headers.get('Content-Type') || '' };
}

// Une seule base en mémoire pour les tests HTTP : le schéma n'est créé qu'une fois
// par processus (ensureSchema garde un drapeau global).
const apiD1 = memoryD1();
const environment = {
  DB: apiD1,
  APP_ORIGIN: 'http://localhost',
  ADMIN_EMAILS: 'admin-qr@test.fr',
  ALLOW_SIGNUP: 'true',
  RESEND_API_KEY: '',
} as never;

test('la route publique /api/qr renvoie une image PNG et refuse les textes invalides', async () => {
  const text = 'Bordero — QR libre';
  const okResponse = await worker.fetch(new Request(`http://localhost${qrImagePath(text)}`), environment);
  assert.equal(okResponse.status, 200);
  assert.match(okResponse.headers.get('Content-Type') || '', /image\/png/);
  const bytes = new Uint8Array(await okResponse.arrayBuffer());
  assert.ok(isPng(bytes), 'corps PNG');

  assert.equal((await appel(environment, '/api/qr')).status, 400);
  assert.equal((await appel(environment, '/api/qr?d=!!!')).status, 400);
  const tooLong = qrImagePath('x'.repeat(MAX_QR_TEXT + 5));
  assert.equal((await appel(environment, tooLong)).status, 400);
});

test('les champs QR libre et visuel Bordero restent réservés à l’administration', () => {
  const lecteur = { id: 'u1', email: 'lecteur@test.fr', full_name: 'Lecteur', role: 'lecteur', data: {} };
  const admin = { id: 'a1', email: 'admin@test.fr', full_name: 'Admin', role: 'admin', data: {} };
  const current = { id: 'c1', lecteur_email: 'lecteur@test.fr', statut: 'au_relais' };
  const patch = {
    qr_libre_texte: 'Retrait Lyon',
    visuel_bordero_id: 'v1',
    visuel_bordero_url: 'https://exemple.test/x.png',
    visuel_bordero_serie: 'S01',
    visuel_bordero_code: 'S01-ABCD',
    format_livre_bordero: 'S',
  };
  const blocked = guardWrite('Commande', lecteur, patch, 'update', { current });
  assert.deepEqual(blocked.blocked.sort(), Object.keys(patch).sort());
  assert.deepEqual(blocked.patch, {});
  assert.deepEqual(guardWrite('Commande', admin, patch, 'update', { current }).blocked, []);
});

test('l’e-mail d’arrivée au relais contient le QR libre quand l’admin l’a défini', async () => {
  const database = new DB(apiD1 as never);

  const adminSignup = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'admin-qr@test.fr', password: 'MotDePasse123!', role: 'admin', full_name: 'Admin' },
  });
  assert.equal(adminSignup.status, 200, JSON.stringify(adminSignup.data));
  const admin = `bordero_session=${adminSignup.cookie}`;

  const lecteurSignup = await appel(environment, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'lecteur-qr@test.fr', password: 'MotDePasse123!', role: 'lecteur', full_name: 'Lecteur' },
  });
  assert.equal(lecteurSignup.status, 200);
  const lecteur = `bordero_session=${lecteurSignup.cookie}`;

  const creation = await appel(environment, '/api/entities/Commande', {
    method: 'POST',
    cookie: admin,
    body: {
      lecteur_email: 'lecteur-qr@test.fr', livre_titre: 'Livre Collecte QR', livre_type: 'Broché',
      zone_nom: 'Lyon, France', mode_livraison: 'collectif', statut: 'au_relais',
    },
  });
  assert.equal(creation.status, 201, JSON.stringify(creation.data));
  const commandeId = String(creation.data.id);

  // Un lecteur ne peut pas poser son propre QR ni son image.
  const refus = await appel(environment, `/api/entities/Commande/${commandeId}`, {
    method: 'PATCH', cookie: lecteur, body: { qr_libre_texte: 'Faux QR' },
  });
  assert.equal(refus.status, 403, JSON.stringify(refus.data));

  // L'admin définit le QR libre et l'image Collecte.
  const patch = await appel(environment, `/api/entities/Commande/${commandeId}`, {
    method: 'PATCH', cookie: admin,
    body: { qr_libre_texte: 'Retrait Lyon — Jean Dupont' },
  });
  assert.equal(patch.status, 200, JSON.stringify(patch.data));
  assert.equal(patch.data.qr_libre_texte, 'Retrait Lyon — Jean Dupont');

  const viseur = await appel(environment, '/api/entities/VisuelBordero', {
    method: 'POST', cookie: admin,
    body: { serie: 'COL', taille: 'M', image_url: 'https://exemple.test/collecte.png', actif: true },
  });
  assert.equal(viseur.status, 201, JSON.stringify(viseur.data));
  const visuelPatch = await appel(environment, `/api/entities/Commande/${commandeId}`, {
    method: 'PATCH', cookie: admin,
    body: {
      visuel_bordero_id: String(viseur.data.id),
      visuel_bordero_url: viseur.data.image_url,
      visuel_bordero_serie: viseur.data.serie,
      visuel_bordero_code: 'COL-ABCD',
      format_livre_bordero: 'M',
    },
  });
  assert.equal(visuelPatch.status, 200, JSON.stringify(visuelPatch.data));

  const commande = await appel(environment, `/api/entities/Commande/${commandeId}`, { cookie: admin });
  const alerte = await appel(environment, '/api/functions/alerterLecteurArrivee', {
    method: 'POST', cookie: admin, body: { data: commande.data },
  });
  assert.equal(alerte.status, 200, JSON.stringify(alerte.data));

  const mails = await database.all<any>('SELECT * FROM outbox WHERE to_email = ?', 'lecteur-qr@test.fr');
  assert.equal(mails.length, 1, 'un e-mail au lecteur');
  const body = String(mails[0].body || '');
  assert.match(body, /Retrait Lyon — Jean Dupont/);
  const qrLine = body.match(/\[QR_IMAGE\] (http:\/\/localhost\/api\/qr\?d=[A-Za-z0-9_-]+)/);
  assert.ok(qrLine, 'ligne du QR dans le corps');
  const html = renderMailHtml(body);
  assert.ok(html.includes(`<img src="${qrLine![1]}"`), 'image QR dans le HTML');
  assert.ok(!html.includes('[QR_IMAGE]'), 'marqueur retiré du HTML');

  assert.equal(
    decodeQrQuery(qrLine![1].split('d=')[1]),
    qrLibreValue(commandeId, 'Retrait Lyon — Jean Dupont'),
    'le QR de l’e-mail porte la référence de la commande et le texte libre',
  );
  const image = await appel(environment, qrLine![1].replace('http://localhost', ''));
  assert.equal(image.status, 200, JSON.stringify(image.data));

  // Le QR sécurisé reste généré à côté ; le relais scanne et retrouve l'image choisie.
  const scanPrep = await appel(environment, '/api/functions/genererQrCommande', {
    method: 'POST', cookie: lecteur, body: { commande_id: commandeId },
  });
  assert.equal(scanPrep.status, 200, JSON.stringify(scanPrep.data));
  assert.equal(scanPrep.data.visuel.serie, 'COL', 'le visuel Collecte choisi par l’admin est conservé');
  assert.ok(scanPrep.data.token.startsWith('BORDERO-SECURE:'));

  const scanRelais = await appel(environment, '/api/functions/validerRetraitBordero', {
    method: 'POST', cookie: admin, body: { token: scanPrep.data.token },
  });
  assert.equal(scanRelais.status, 200, JSON.stringify(scanRelais.data));
  assert.equal(scanRelais.data.valide, true);
  assert.equal(scanRelais.data.action, 'retrait_lecteur');
  assert.equal(scanRelais.data.commande.visuel_bordero_url, 'https://exemple.test/collecte.png');
});
