// Parcours relais : deux commandes partagent le même texte libre, chacune a son
// QR préfixé et son image Bordero. On décode les deux QR puis on vérifie que
// l'écran relais retrouve la bonne commande et la bonne image pour chacun.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import jsQR from 'jsqr/dist/jsQR.js';
import { encodeQr, parseQrLibre, qrLibreValue } from '../base44/shared/qr.ts';
import { resoudreScanRelais } from '../base44/shared/relaisScan.ts';
import worker from '../server/index.ts';
import { memoryD1 } from './memory-db.ts';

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

// Rend la matrice QR en pixels noirs/blancs, puis la relit comme le ferait un lecteur.
function decoderQr(texte: string): string {
  const { size, modules } = encodeQr(texte);
  const marge = 4;
  const echelle = 4;
  const dimension = (size + marge * 2) * echelle;
  const pixels = new Uint8ClampedArray(dimension * dimension * 4).fill(255);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!modules[y][x]) continue;
      for (let dy = 0; dy < echelle; dy += 1) {
        for (let dx = 0; dx < echelle; dx += 1) {
          const index = (((y + marge) * echelle + dy) * dimension + (x + marge) * echelle + dx) * 4;
          pixels[index] = 0;
          pixels[index + 1] = 0;
          pixels[index + 2] = 0;
        }
      }
    }
  }
  const decode = jsQR(pixels, dimension, dimension);
  assert.ok(decode, 'le QR doit être lisible');
  return decode.data;
}

test('parcours relais : deux QR libres décodés retrouvent chacun leur commande et leur image Bordero', async () => {
  const d1 = memoryD1();
  const environment = {
    DB: d1,
    APP_ORIGIN: 'http://localhost',
    ADMIN_EMAILS: 'admin-relais-scan@test.fr',
    ALLOW_SIGNUP: 'true',
    RESEND_API_KEY: '',
  } as never;

  const admin = await signup(environment, 'admin-relais-scan@test.fr', 'admin');
  const relais = await signup(environment, 'relais-scan@test.fr', 'relais');

  const pointRelais = await appel(environment, '/api/entities/PointRelais', {
    method: 'POST',
    cookie: admin,
    body: {
      nom: 'Relais Lyon Part-Dieu', adresse: '10 rue Garibaldi', ville: 'Lyon', pays_code: 'FR',
      pays_nom: 'France', type_commerce: 'Café', gerant_email: 'relais-scan@test.fr',
      telephone: '0400000000', horaires: '9h-19h', validation_admin: 'valide', actif: true, stock_actuel: 2,
    },
  });
  assert.equal(pointRelais.status, 201, JSON.stringify(pointRelais.data));
  const relaisId = String(pointRelais.data.id);

  const me = await appel(environment, '/api/auth/me', { cookie: relais });
  const relaisUserId = String(me.data?.id || me.data?.user?.id || '');
  assert.ok(relaisUserId, 'compte relais identifié');
  const lien = await appel(environment, `/api/entities/User/${relaisUserId}`, {
    method: 'PATCH',
    cookie: admin,
    body: {
      role: 'relais', relais_valide: true, relais_validation_status: 'valide', point_relais_id: relaisId,
    },
  });
  assert.equal(lien.status, 200, JSON.stringify(lien.data));

  const visuelUn = await appel(environment, '/api/entities/VisuelBordero', {
    method: 'POST', cookie: admin,
    body: { serie: 'LYO1', taille: 'M', image_url: '/assets/404.png', actif: true },
  });
  assert.equal(visuelUn.status, 201, JSON.stringify(visuelUn.data));
  const visuelDeux = await appel(environment, '/api/entities/VisuelBordero', {
    method: 'POST', cookie: admin,
    body: { serie: 'LYO2', taille: 'M', image_url: '/assets/logo-bordero.png', actif: true },
  });
  assert.equal(visuelDeux.status, 201, JSON.stringify(visuelDeux.data));

  const textePartage = 'Retrait Lyon — Jean Dupont';
  const baseCommande = {
    lecteur_email: 'lecteur@bordero.test', livre_type: 'Broché', zone_nom: 'Lyon, France',
    point_relais_id: relaisId, point_relais_nom: 'Relais Lyon Part-Dieu', mode_livraison: 'collectif',
    statut: 'au_relais', qr_libre_texte: textePartage, format_livre_bordero: 'M',
  };
  const commandeUn = await appel(environment, '/api/entities/Commande', {
    method: 'POST', cookie: admin,
    body: {
      ...baseCommande, livre_titre: 'Doublon Un',
      visuel_bordero_id: visuelUn.data.id, visuel_bordero_url: visuelUn.data.image_url,
      visuel_bordero_serie: visuelUn.data.serie, visuel_bordero_code: 'LYO1-AAAA',
    },
  });
  assert.equal(commandeUn.status, 201, JSON.stringify(commandeUn.data));
  const commandeDeux = await appel(environment, '/api/entities/Commande', {
    method: 'POST', cookie: admin,
    body: {
      ...baseCommande, livre_titre: 'Doublon Deux',
      visuel_bordero_id: visuelDeux.data.id, visuel_bordero_url: visuelDeux.data.image_url,
      visuel_bordero_serie: visuelDeux.data.serie, visuel_bordero_code: 'LYO2-BBBB',
    },
  });
  assert.equal(commandeDeux.status, 201, JSON.stringify(commandeDeux.data));

  const idUn = String(commandeUn.data.id);
  const idDeux = String(commandeDeux.data.id);
  const qrUn = qrLibreValue(idUn, textePartage);
  const qrDeux = qrLibreValue(idDeux, textePartage);
  assert.notEqual(qrUn, qrDeux, 'deux commandes, deux QR distincts');

  // 1. QR libre décodé depuis la matrice imprimable.
  const decodeUn = decoderQr(qrUn);
  const decodeDeux = decoderQr(qrDeux);
  assert.equal(decodeUn, qrUn);
  assert.equal(decodeDeux, qrDeux);
  assert.deepEqual(parseQrLibre(decodeUn), { commandeId: idUn, texte: textePartage });
  assert.deepEqual(parseQrLibre(decodeDeux), { commandeId: idDeux, texte: textePartage });

  // 2. Même chemin de recherche que l'écran relais, avec les droits du compte relais.
  const deps = {
    getCommande: async (id: string) => {
      const response = await appel(environment, `/api/entities/Commande/${id}`, { cookie: relais });
      return response.status === 200 ? response.data : null;
    },
    listCommandes: async () => {
      const response = await appel(environment, '/api/entities/Commande?limit=300', { cookie: relais });
      assert.equal(response.status, 200, JSON.stringify(response.data));
      return response.data;
    },
    relaisId,
    matchCommande: (commande: Record<string, any>, valeur: string) => (
      [commande.id, commande.visuel_bordero_code].includes(valeur)
    ),
  };

  const resultatUn = await resoudreScanRelais(decodeUn, deps);
  assert.equal(resultatUn.errorKey, undefined);
  assert.equal(resultatUn.commande?.id, idUn);
  assert.equal(resultatUn.commande?.livre_titre, 'Doublon Un');
  assert.equal(resultatUn.commande?.visuel_bordero_code, 'LYO1-AAAA');
  assert.equal(resultatUn.commande?.visuel_bordero_url, '/assets/404.png');

  const resultatDeux = await resoudreScanRelais(decodeDeux, deps);
  assert.equal(resultatDeux.errorKey, undefined);
  assert.equal(resultatDeux.commande?.id, idDeux);
  assert.equal(resultatDeux.commande?.livre_titre, 'Doublon Deux');
  assert.equal(resultatDeux.commande?.visuel_bordero_code, 'LYO2-BBBB');
  assert.equal(resultatDeux.commande?.visuel_bordero_url, '/assets/logo-bordero.png');

  // L'ancien QR texte seul reste refusé quand plusieurs commandes partagent ce texte.
  const ambigu = await resoudreScanRelais(textePartage, deps);
  assert.equal(ambigu.commande, undefined);
  assert.equal(ambigu.errorKey, 'rel_scan_free_qr_ambiguous');
});
