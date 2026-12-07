import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { requireAdmin } from '../../shared/adminAuth.ts';
import { escapeHtml } from '../../shared/html.ts';

const APP_URL = 'https://bordero.base44.app';
const MAX_PAR_ENVOI = 50;

function euros(value: unknown): string {
  return `${Number(value || 0).toFixed(2).replace('.', ',')} \u20ac`;
}

function buildVariables(commande: Record<string, any>) {
  const total = Number(commande.montant_paye || 0);
  const livraison = Number(commande.frais_port_ref || 0);
  const livre = Math.max(0, Number((total - livraison).toFixed(2)));
  const date = new Date(commande.facture_emise_le || commande.created_date || Date.now())
    .toLocaleDateString('fr-FR');
  const reference = commande.facture_reference || commande.id;

  return {
    facture_reference: escapeHtml(reference),
    date_facture: escapeHtml(date),
    lecteur_email: escapeHtml(commande.lecteur_email || ''),
    livre_titre: escapeHtml(commande.livre_titre || 'Livre Bordero'),
    livre_auteur: escapeHtml(commande.livre_auteur || ''),
    zone_nom: escapeHtml(commande.zone_nom || 'Destination a confirmer'),
    mode_livraison: escapeHtml(commande.mode_livraison || 'express'),
    montant_livre: euros(livre),
    montant_livraison: euros(livraison),
    montant_total: euros(total),
    facture_url: commande.facture_url || `${APP_URL}/etagere`,
    app_url: APP_URL,
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const auth = await requireAdmin(base44);
    if (auth.response) return auth.response;

    const body = await req.json().catch(() => ({}));
    const ids: string[] = Array.isArray(body.commande_ids)
      ? body.commande_ids.filter(Boolean).map(String)
      : (body.commande_id ? [String(body.commande_id)] : []);

    if (!ids.length) {
      return Response.json({ error: 'Aucune facture selectionnee' }, { status: 400 });
    }
    if (ids.length > MAX_PAR_ENVOI) {
      return Response.json({ error: `${MAX_PAR_ENVOI} factures maximum par envoi` }, { status: 400 });
    }

    const results = [];

    for (const id of ids) {
      const commande = await base44.asServiceRole.entities.Commande.get(id).catch(() => null);
      if (!commande) {
        results.push({ id, ok: false, error: 'Commande introuvable' });
        continue;
      }
      if (!commande.lecteur_email) {
        results.push({ id, ok: false, error: 'Email du lecteur manquant' });
        continue;
      }
      if (!commande.facture_reference) {
        results.push({ id, ok: false, error: 'Facture non generee' });
        continue;
      }

      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: String(commande.lecteur_email).trim(),
          template_name: 'FactureBordero',
          variables: buildVariables(commande),
        });

        await base44.asServiceRole.entities.Commande.update(id, {
          facture_envoi_statut: 'envoyee',
          facture_envoyee_le: new Date().toISOString(),
          facture_envoi_erreur: '',
        }).catch(() => {});

        results.push({ id, ok: true, to: commande.lecteur_email });
      } catch (error) {
        const message = error?.message || 'Envoi impossible';
        await base44.asServiceRole.entities.Commande.update(id, {
          facture_envoi_statut: 'echec',
          facture_envoi_erreur: String(message).slice(0, 300),
        }).catch(() => {});
        results.push({ id, ok: false, error: message });
      }
    }

    const envoyees = results.filter(r => r.ok).length;
    return Response.json({
      success: envoyees > 0,
      envoyees,
      echecs: results.length - envoyees,
      results,
    });
  } catch (error) {
    return Response.json({ error: error?.message || 'Envoi impossible' }, { status: 500 });
  }
}
