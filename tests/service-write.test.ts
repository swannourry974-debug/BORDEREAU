// Le webhook Stripe crée la commande avec le rôle service : ce statut « payee »
// ne doit pas être écrasé par la garde réservée aux écritures du navigateur.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEntity } from '../server/entities';
import { memoryDb } from './memory-db';

test('le rôle service crée une commande déjà payée', async () => {
  const db = memoryDb();
  const record = await createEntity({ db, user: null, service: true }, 'Commande', {
    lecteur_email: 'lecteur@test.fr',
    livre_titre: 'Le Livre voyageur',
    zone_nom: 'France',
    mode_livraison: 'express',
    statut: 'payee',
    montant_paye: 12.5,
    stripe_session_id: 'cs_test_1',
  });

  assert.equal(record.statut, 'payee');
  const stored = await db.first<{ doc: string }>(
    'SELECT doc FROM entity_rows WHERE entity = ? AND id = ?',
    'Commande',
    record.id,
  );
  assert.ok(stored);
  assert.equal(JSON.parse(stored.doc).statut, 'payee');
});
