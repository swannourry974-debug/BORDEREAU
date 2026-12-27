import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const MONTANT_MAX = 100000;
const ADMIN_ROLES = new Set(['admin', 'admin_secondaire']);

function normalizeEmail(value: unknown): string {
  return String(value || '').trim().toLowerCase();
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['voyageur', 'admin', 'admin_secondaire'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const missionId = String(body.mission_id || '').trim();
    const commandeId = String(body.commande_id || '').trim();
    const isbn = String(body.code_barre_isbn || '').trim();
    const ticketUrl = String(body.ticket_caisse_url || '').trim();
    const montantTicket = Number(body.ticket_montant);

    if (!missionId && !commandeId) {
      return Response.json({ error: 'mission_id ou commande_id requis.' }, { status: 400 });
    }
    if (!isbn) return Response.json({ error: 'ISBN requis.' }, { status: 400 });
    if (!ticketUrl.startsWith(`r2://private/${user.id}/`)) {
      return Response.json({ error: 'Ticket de caisse invalide.' }, { status: 400 });
    }
    if (!Number.isFinite(montantTicket) || montantTicket <= 0 || montantTicket > MONTANT_MAX) {
      return Response.json({ error: 'Montant du ticket invalide.' }, { status: 400 });
    }

    const isAdminUser = ADMIN_ROLES.has(user.role);
    let mission = null;
    if (missionId) {
      mission = await base44.asServiceRole.entities.MissionVoyageur.get(missionId).catch(() => null);
      if (!mission) return Response.json({ error: 'Mission introuvable.' }, { status: 404 });
      const ownsMission = normalizeEmail(mission.voyageur_email) === normalizeEmail(user.email);
      if (!ownsMission && !isAdminUser) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
      if (commandeId && mission.commande_id && mission.commande_id !== commandeId) {
        return Response.json({ error: 'Mission liée à une autre commande.' }, { status: 409 });
      }
    }

    // Une mission déjà liée à une commande est mise à jour, jamais dupliquée.
    const targetCommandeId = commandeId || String(mission?.commande_id || '').trim();
    let commande = null;
    if (targetCommandeId) {
      commande = await base44.asServiceRole.entities.Commande.get(targetCommandeId).catch(() => null);
      if (!commande) return Response.json({ error: 'Commande introuvable.' }, { status: 404 });
      if (!isAdminUser) {
        const assigned = normalizeEmail(commande.voyageur_email) === normalizeEmail(user.email);
        const ownOrder = !!commande.created_by_id && commande.created_by_id === user.id;
        if (!assigned || ownOrder || commande.mode_livraison !== 'express') {
          return Response.json({ error: 'Forbidden' }, { status: 403 });
        }
      }
    }

    if (commande) {
      const prixAttendu = Number(commande.prix_livre_neuf || 0);
      const ecartPrix = prixAttendu > 0 ? Math.round((montantTicket - prixAttendu) * 100) / 100 : 0;
      const alertePrix = prixAttendu > 0 && Math.abs(ecartPrix) > 2;
      const updated = await base44.asServiceRole.entities.Commande.update(commande.id, {
        code_barre_isbn: isbn,
        ticket_caisse_url: ticketUrl,
        ticket_montant: montantTicket,
        ecart_prix_ticket: ecartPrix,
        alerte_prix_livre: alertePrix ? `Écart ticket ${ecartPrix.toFixed(2)} € par rapport au prix Google.` : '',
        scan_valide_par_voyageur: true,
        voyageur_email: commande.voyageur_email || user.email,
        // Ne rétrograde pas une commande déjà prise en charge ou en route vers le relais.
        statut: ['en_preparation', 'en_transit', 'au_relais', 'livree'].includes(commande.statut) ? commande.statut : 'payee',
        validation_admin: 'en_attente',
        ...(mission ? { mission_id: commande.mission_id || mission.id } : {}),
      });
      return Response.json({ success: true, commande: updated }, { status: 200 });
    }

    if (!mission) return Response.json({ error: 'mission_id requis.' }, { status: 400 });

    const created = await base44.asServiceRole.entities.Commande.create({
      livre_titre: String(mission.livre || 'Livre'),
      lecteur_email: 'inconnu@bordero.com',
      zone_nom: String(mission.ville_destination || 'France'),
      mode_livraison: 'express',
      mission_id: mission.id,
      code_barre_isbn: isbn,
      ticket_caisse_url: ticketUrl,
      ticket_montant: montantTicket,
      ecart_prix_ticket: 0,
      alerte_prix_livre: 'Prix Google indisponible : remboursement achat à régulariser sur justificatif.',
      scan_valide_par_voyageur: true,
      voyageur_email: user.email,
      statut: 'payee',
      validation_admin: 'en_attente',
    });

    // Relie la mission pour qu'un prochain scan mette à jour cette commande.
    try {
      await base44.asServiceRole.entities.MissionVoyageur.update(mission.id, { commande_id: created.id });
    } catch (linkError) {
      const removed = await base44.asServiceRole.entities.Commande.delete(created.id)
        .then(() => true)
        .catch(() => false);
      const message = linkError?.message || 'erreur inconnue';
      return Response.json({
        error: removed
          ? `La mission n'a pas pu être liée à la commande (${message}). La commande créée a été supprimée.`
          : `La mission n'a pas pu être liée à la commande ${created.id} (${message}), et la suppression de secours a échoué.`,
      }, { status: 500 });
    }

    return Response.json({ success: true, commande: created }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
