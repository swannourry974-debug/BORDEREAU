import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const MONTANT_MAX = 100000;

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
    const isbn = String(body.code_barre_isbn || '').trim();
    const ticketUrl = String(body.ticket_caisse_url || '').trim();
    const montantTicket = Number(body.ticket_montant);

    if (!isbn) return Response.json({ error: 'ISBN requis.' }, { status: 400 });
    if (!ticketUrl.startsWith(`r2://private/${user.id}/`)) {
      return Response.json({ error: 'Ticket de caisse invalide.' }, { status: 400 });
    }
    if (!Number.isFinite(montantTicket) || montantTicket <= 0 || montantTicket > MONTANT_MAX) {
      return Response.json({ error: 'Montant du ticket invalide.' }, { status: 400 });
    }

    const missionId = String(body.mission_id || '').trim();
    let mission = null;
    if (missionId) {
      mission = await base44.asServiceRole.entities.MissionVoyageur.get(missionId).catch(() => null);
      if (!mission) return Response.json({ error: 'Mission introuvable.' }, { status: 404 });
      const ownsMission = normalizeEmail(mission.voyageur_email) === normalizeEmail(user.email);
      if (!ownsMission && !['admin', 'admin_secondaire'].includes(user.role)) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const livreTitre = String(mission?.livre || body.livre_titre || '').trim();
    const lecteurEmail = normalizeEmail(body.lecteur_email || mission?.lecteur_email) || 'inconnu@bordero.com';
    const zoneNom = String(mission?.ville_destination || body.zone_nom || '').trim() || 'France';

    const commande = await base44.asServiceRole.entities.Commande.create({
      livre_titre: livreTitre || 'Livre',
      lecteur_email: lecteurEmail,
      zone_nom: zoneNom,
      mode_livraison: 'express',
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

    return Response.json({ success: true, commande }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
