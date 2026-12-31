import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const ALLOWED_MISSION_STATUTS = new Set(['acceptee', 'engagee', 'en_transit']);

function isValidTicketFileUri(value: string): boolean {
  if (!value || value.length > 1000 || /[\s\u0000-\u001f]/.test(value)) return false;
  if (value.startsWith('r2://')) return /^r2:\/\/[a-zA-Z0-9/_\-.]+$/.test(value) && !value.includes('..');
  if (value.startsWith('/api/files/')) return /^\/api\/files\/[a-zA-Z0-9/_\-.]+$/.test(value) && !value.includes('..');
  if (value.startsWith('https://')) {
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }
  return !value.includes(':') && !value.includes('..') && /^[a-zA-Z0-9][a-zA-Z0-9/_\-.]+$/.test(value);
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Non authentifié' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const missionId = String(body.mission_id || '').trim();
    const isbn = String(body.isbn || '').trim();
    const ticketFileUri = String(body.ticket_file_uri || '').trim();
    const montantTicket = Number(body.ticket_montant);

    if (!missionId || !isbn || !ticketFileUri || !(montantTicket > 0)) {
      return Response.json({ error: 'Paramètres manquants ou invalides' }, { status: 400 });
    }
    if (!isValidTicketFileUri(ticketFileUri)) {
      return Response.json({ error: 'URI de justificatif non autorisée' }, { status: 400 });
    }

    const mission = await base44.asServiceRole.entities.MissionVoyageur.get(missionId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!mission) return Response.json({ error: 'Mission introuvable' }, { status: 404 });

    const isAdmin = user.role === 'admin' || user.role === 'admin_secondaire';
    if (!isAdmin && mission.voyageur_email !== user.email) {
      return Response.json({ error: 'Accès refusé : mission non assignée à ce voyageur' }, { status: 403 });
    }
    if (!isAdmin && !ALLOWED_MISSION_STATUTS.has(mission.statut)) {
      return Response.json({ error: 'Statut de mission incompatible avec cette action' }, { status: 409 });
    }

    let commande = null;
    if (mission.commande_id) {
      commande = await base44.asServiceRole.entities.Commande.get(mission.commande_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    }
    if (!commande && mission.livre) {
      const list = await base44.asServiceRole.entities.Commande.filter(
        { voyageur_email: user.email, livre_titre: mission.livre },
        '-updated_date',
        1
      ).catch(() => []);
      commande = (list?.items || list || [])[0] || null;
    }

    if (!commande) {
      return Response.json({ error: 'Commande associée introuvable' }, { status: 404 });
    }
    if (!isAdmin && commande.voyageur_email && commande.voyageur_email !== user.email) {
      return Response.json({ error: 'Accès refusé sur cette commande' }, { status: 403 });
    }

    const prixAttendu = Number(commande.prix_livre_neuf || 0);
    const ecartPrix = prixAttendu > 0 ? Math.round((montantTicket - prixAttendu) * 100) / 100 : 0;
    const alertePrix = prixAttendu > 0 && Math.abs(ecartPrix) > 2;

    const updatedCommande = await base44.asServiceRole.entities.Commande.update(commande.id, {
      code_barre_isbn: isbn,
      ticket_caisse_url: ticketFileUri,
      ticket_montant: montantTicket,
      ecart_prix_ticket: ecartPrix,
      alerte_prix_livre: alertePrix ? `Écart ticket ${ecartPrix.toFixed(2)} € par rapport au prix Google.` : '',
      scan_valide_par_voyageur: true,
      validation_admin: 'en_attente',
    });

    const updatedMission = await base44.asServiceRole.entities.MissionVoyageur.update(mission.id, {
      statut: 'engagee',
      ticket_url: ticketFileUri,
    });

    return Response.json({ success: true, commande: updatedCommande, mission: updatedMission });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}