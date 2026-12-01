import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Attribution et révocation du point relais d'un compte.
// Seul un administrateur peut écrire ce champ verrouillé ; aucun point relais
// n'est créé automatiquement quand l'enregistrement manque.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Authentification requise' }, { status: 401 });
    if (!['admin', 'admin_secondaire'].includes(user.role)) {
      return Response.json({ error: 'Accès administrateur requis' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const userId = String(body.user_id || '').trim();
    const userEmail = String(body.user_email || '').trim().toLowerCase();
    const pointRelaisId = String(body.point_relais_id || '').trim();

    let targetId = userId;
    if (!targetId) {
      if (!userEmail) return Response.json({ error: 'user_id ou user_email requis' }, { status: 400 });
      const page = await base44.asServiceRole.entities.User.filter({ email: userEmail }, '-updated_date', 1);
      const found = (page?.items || page || [])[0];
      if (!found) return Response.json({ error: 'Compte utilisateur introuvable' }, { status: 404 });
      targetId = found.id;
    }

    if (pointRelaisId) {
      const relais = await base44.asServiceRole.entities.PointRelais.get(pointRelaisId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!relais) return Response.json({ error: 'Point relais introuvable' }, { status: 404 });
      if (relais.validation_admin !== 'valide') {
        return Response.json({ error: 'Point relais non validé par un administrateur' }, { status: 409 });
      }
    }

    const updated = await base44.asServiceRole.entities.User.update(targetId, { point_relais_id: pointRelaisId });
    return Response.json({
      ok: true,
      user_id: targetId,
      point_relais_id: pointRelaisId,
      point_relais_attribue: Boolean(pointRelaisId),
      user: { id: updated?.id, point_relais_id: updated?.point_relais_id || '' },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}