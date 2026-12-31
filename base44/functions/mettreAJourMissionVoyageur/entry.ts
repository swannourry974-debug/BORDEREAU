import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Non authentifié' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const missionId = String(body.mission_id || '').trim();
    const action = String(body.action || '').trim();

    if (!missionId || !['photo', 'engager', 'liberer'].includes(action)) {
      return Response.json({ error: 'Paramètres invalides' }, { status: 400 });
    }

    const mission = await base44.asServiceRole.entities.MissionVoyageur.get(missionId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!mission) return Response.json({ error: 'Mission introuvable' }, { status: 404 });

    const isAdmin = user.role === 'admin' || user.role === 'admin_secondaire';
    if (!isAdmin && mission.voyageur_email !== user.email) {
      return Response.json({ error: 'Accès refusé' }, { status: 403 });
    }

    if (action === 'photo') {
      if (!isAdmin && !['acceptee', 'engagee', 'en_transit'].includes(mission.statut)) {
        return Response.json({ error: 'Action non autorisée pour ce statut' }, { status: 409 });
      }
      const fileUri = String(body.justificatif_photo_uri || '').trim();
      const fileName = String(body.justificatif_photo_nom || '').trim();
      if (!fileUri) return Response.json({ error: 'justificatif_photo_uri requis' }, { status: 400 });
      const validUri =
        fileUri.length <= 1000 &&
        !/[\s\u0000-\u001f]/.test(fileUri) &&
        !fileUri.includes('..') &&
        (
          /^r2:\/\/[a-zA-Z0-9/_\-.]+$/.test(fileUri) ||
          /^\/api\/files\/[a-zA-Z0-9/_\-.]+$/.test(fileUri) ||
          (fileUri.startsWith('https://') && (() => { try { return new URL(fileUri).protocol === 'https:'; } catch { return false; } })()) ||
          (!fileUri.includes(':') && /^[a-zA-Z0-9][a-zA-Z0-9/_\-.]+$/.test(fileUri))
        );
      if (!validUri) return Response.json({ error: 'URI de justificatif non autorisée' }, { status: 400 });

      const updated = await base44.asServiceRole.entities.MissionVoyageur.update(mission.id, {
        justificatif_photo_uri: fileUri,
        justificatif_photo_nom: fileName,
        justificatif_photo_date: new Date().toISOString(),
      });
      return Response.json({ success: true, mission: updated });
    }

    if (action === 'engager') {
      if (!isAdmin && !['acceptee', 'engagee'].includes(mission.statut)) {
        return Response.json({ error: 'Action non autorisée pour ce statut' }, { status: 409 });
      }
      const updated = await base44.asServiceRole.entities.MissionVoyageur.update(mission.id, {
        statut: 'engagee',
      });
      return Response.json({ success: true, mission: updated });
    }

    // action === 'liberer'
    if (!isAdmin && !['acceptee', 'engagee'].includes(mission.statut)) {
      return Response.json({ error: 'Impossible de libérer une mission déjà en transit ou livrée' }, { status: 409 });
    }

    const updated = await base44.asServiceRole.entities.MissionVoyageur.update(mission.id, {
      voyageur_email: '',
      statut: 'disponible',
      numero_ordre: null,
      commission: null,
    });

    if (mission.commande_id) {
      const commande = await base44.asServiceRole.entities.Commande.get(mission.commande_id).catch(() => null);
      if (commande && commande.statut === 'en_preparation' && commande.voyageur_email === mission.voyageur_email) {
        await base44.asServiceRole.entities.Commande.update(commande.id, {
          statut: 'payee',
          voyageur_email: '',
          mission_id: '',
        });
      }
    }

    return Response.json({ success: true, mission: updated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}