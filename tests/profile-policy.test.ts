import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterSelfUserPatch, guardWrite } from '../server/policies.ts';

const lecteur = { id: 'u1', email: 'lecteur@test.fr', full_name: 'Lecteur', role: 'lecteur', data: {} };
const admin = { id: 'a1', email: 'admin@test.fr', full_name: 'Admin', role: 'admin', data: {} };

test("interdit à un utilisateur de s'attacher à un point relais", () => {
  const filtered = filterSelfUserPatch(lecteur, { point_relais_id: 'relais-victime', full_name: 'Jean' });
  assert.deepEqual(filtered.rejected, ['point_relais_id']);
  assert.equal(filtered.patch.point_relais_id, undefined);
  assert.equal(filtered.patch.full_name, 'Jean');
});

test("interdit aussi le nom du point relais", () => {
  assert.deepEqual(filterSelfUserPatch(lecteur, { point_relais_nom: 'Café Lumière' }).rejected, ['point_relais_nom']);
});

test("laisse un administrateur modifier ces champs", () => {
  const filtered = filterSelfUserPatch(admin, { point_relais_id: 'relais-1' });
  assert.deepEqual(filtered.rejected, []);
  assert.equal(filtered.patch.point_relais_id, 'relais-1');
});

test("force le statut d'une commande créée par un utilisateur", () => {
  const created = guardWrite('Commande', lecteur, { statut: 'payee', montant_paye: 0 }, 'create');
  assert.equal(created.patch.statut, 'en_attente_paiement');
});

test('conserve le statut demandé par un administrateur', () => {
  assert.equal(guardWrite('Commande', admin, { statut: 'payee' }, 'create').patch.statut, 'payee');
});

test('ne touche pas aux autres entités', () => {
  assert.equal(guardWrite('MissionVoyageur', lecteur, { statut: 'disponible' }, 'create').patch.statut, 'disponible');
});
