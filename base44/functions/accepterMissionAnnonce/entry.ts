import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { commissionForMission, MAX_MISSIONS_VALISE } from '../../shared/commission.ts';

const RESERVATION_HOURS = 24;
const ACTIVE_STATUSES = ['acceptee', 'engagee', 'en_transit', 'deposee_relais'];

function rows(page) {
  return page?.items || page || [];
}

// Accepter une mission crée une réservation (statut « acceptee »).
// Le vol et le scan ISBN sont demandés à l'étape de validation, pas ici.
// La commission et le rang sont calculés ici, jamais acceptés depuis le client.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.voyageur_bloque || user.voyageur_validation_status === 'bloque') {
      return Response.json({ error: 'Profil voyageur bloqué.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const missionId = String(body.mission_id || body.missionId || '').trim();
    if (!missionId) return Response.json({ error: 'mission_id requis' }, { status: 400 });

    const mission = await base44.asServiceRole.entities.MissionVoyageur.get(missionId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!mission) return Response.json({ error: 'Annonce introuvable' }, { status: 404 });
    if (mission.mode_livraison !== 'express' || mission.statut !== 'disponible') {
      return Response.json({ error: 'Annonce indisponible', statut: mission.statut }, { status: 409 });
    }

    const mine = rows(await base44.asServiceRole.entities.MissionVoyageur.filter({ voyageur_email: user.email }, '-updated_date', 100).catch(() => []));
    const active = mine.filter((item) => ACTIVE_STATUSES.includes(item.statut));

    if (active.some((item) => item.statut === 'acceptee' && item.validation_soumise_at)) {
      return Response.json({ error: 'Validation en cours : attendez la réponse avant d’accepter une autre mission.' }, { status: 409 });
    }
    if (active.length >= MAX_MISSIONS_VALISE) {
      return Response.json({ error: `Valise complète : ${MAX_MISSIONS_VALISE} missions maximum.` }, { status: 409 });
    }
    if (mission.commande_id && active.some((item) => item.commande_id === mission.commande_id)) {
      return Response.json({ error: 'Ce livre est déjà dans votre valise.' }, { status: 409 });
    }

    const now = new Date();
    const reservation = new Date(now.getTime() + RESERVATION_HOURS * 60 * 60 * 1000);
    if (mission.date_limite) {
      const limite = new Date(mission.date_limite);
      if (Number.isFinite(limite.getTime()) && limite < reservation) reservation.setTime(limite.getTime());
    }

    const commande = mission.commande_id
      ? await base44.asServiceRole.entities.Commande.get(mission.commande_id).catch(() => null)
      : null;
    const commission = commissionForMission(mission, commande);
    const rang = Math.min(MAX_MISSIONS_VALISE, active.length + 1);

    const updatedMission = await base44.asServiceRole.entities.MissionVoyageur.update(mission.id, {
      voyageur_email: user.email,
      statut: 'acceptee',
      numero_ordre: rang,
      commission,
      acceptee_at: now.toISOString(),
      reservation_expire_at: reservation.toISOString(),
      validation_soumise_at: '',
      isbn_verifie: '',
      isbn_verifie_at: '',
      voyage_id: '',
      trajet_label: mission.ville_destination || 'Destination',
      depart_ville: '',
    });

    return Response.json({ success: true, mission: updatedMission });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
