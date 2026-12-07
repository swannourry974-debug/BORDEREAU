import React from 'react';
import CouponButton from '@/components/shared/CouponButton';
import BorderoSecurityPass from '@/components/security/BorderoSecurityPass';

const STEPS = [
  { key: 'payee', label: 'En préparation' },
  { key: 'en_transit', label: 'Expédié / En cours d’acheminement' },
  { key: 'au_relais', label: 'Disponible en point relais / Livré' },
];

const PAPER = {
  background: 'var(--bordero-surface-strong)',
  border: '1px solid var(--bordero-line)',
  borderRadius: 'var(--bordero-radius-md)',
  boxShadow: 'var(--bordero-shadow-paper)',
};

const EYEBROW = {
  fontFamily: "'Inter', sans-serif",
  fontSize: 9,
  fontWeight: 800,
  letterSpacing: '0.22em',
  textTransform: 'uppercase',
  color: 'var(--encre-douce)',
};

function activeIndex(statut) {
  if (statut === 'livree' || statut === 'au_relais') return 2;
  if (statut === 'en_transit') return 1;
  if (statut === 'payee') return 0;
  return -1;
}

const euros = (value) => `${Number(value || 0).toFixed(2)} €`;

function factureHtml(commande) {
  const date = new Date(commande.facture_emise_le || commande.created_date || Date.now()).toLocaleDateString('fr-FR');
  const reference = commande.facture_reference || commande.id;
  const total = Number(commande.montant_paye || 0);
  const livre = commande.livre_titre || 'Livre Bordero';
  const auteur = commande.livre_auteur || '';
  const destination = commande.zone_nom || 'Destination à confirmer';
  const mode = commande.mode_livraison || '—';
  const lecteur = commande.lecteur_email || '';

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Facture ${reference} — Bordero</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px 18px; background: #E4D7BE; color: #1E1A18; font-family: Georgia, 'Times New Roman', serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { width: 100%; max-width: 720px; margin: 0 auto; padding: 40px 40px 32px; background: #FFF8EA; border: 1px solid #E2CFA6; border-radius: 12px; box-shadow: 0 18px 42px rgba(59,42,35,0.16); }
  .head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 18px; align-items: flex-start; }
  .brand { font-size: 24px; font-weight: 700; letter-spacing: 6px; color: #6E1E2E; line-height: 1; }
  .brand-sub { margin-top: 8px; font-family: Helvetica, Arial, sans-serif; font-size: 9px; font-weight: 700; letter-spacing: 2.4px; text-transform: uppercase; color: #6B5545; }
  .doc { text-align: right; }
  .doc-label { font-family: Helvetica, Arial, sans-serif; font-size: 9px; font-weight: 700; letter-spacing: 2.4px; text-transform: uppercase; color: #6B5545; }
  .doc-ref { margin-top: 6px; font-size: 17px; font-weight: 700; color: #6E1E2E; }
  .doc-date { margin-top: 4px; font-size: 12px; color: #6B5545; }
  .rule { height: 1px; margin: 22px 0; background: #C7A15A; }
  h1 { margin: 0 0 6px; font-size: 22px; color: #6E1E2E; letter-spacing: -0.01em; }
  .lead { margin: 0; font-size: 13px; line-height: 1.7; color: #6B5545; }
  .grid { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 20px; }
  .box { flex: 1 1 240px; padding: 16px 18px; background: #F7EEDC; border: 1px dashed #C7A15A; border-radius: 10px; }
  .box-title { font-family: Helvetica, Arial, sans-serif; font-size: 9px; font-weight: 700; letter-spacing: 2.2px; text-transform: uppercase; color: #6B5545; margin-bottom: 8px; }
  .box p { margin: 0; font-size: 13px; line-height: 1.7; }
  table { width: 100%; margin-top: 20px; border-collapse: collapse; }
  th { padding: 0 0 8px; border-bottom: 1px solid #C7A15A; font-family: Helvetica, Arial, sans-serif; font-size: 9px; font-weight: 700; letter-spacing: 1.8px; text-transform: uppercase; color: #6B5545; text-align: left; }
  th.num, td.num { text-align: right; }
  td { padding: 12px 0; border-bottom: 1px solid #EFE0C2; font-size: 13px; vertical-align: top; }
  .item-title { font-weight: 700; }
  .item-meta { margin-top: 3px; font-family: Helvetica, Arial, sans-serif; font-size: 10px; color: #6B5545; }
  .total { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-top: 16px; padding: 14px 18px; background: #F7EEDC; border: 1px solid #C7A15A; border-radius: 10px; }
  .total-label { font-family: Helvetica, Arial, sans-serif; font-size: 10px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #6B5545; }
  .total-value { font-size: 26px; font-weight: 700; color: #6E1E2E; }
  .note { margin-top: 22px; font-size: 11px; line-height: 1.7; color: #6B5545; }
  .foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; margin-top: 26px; padding-top: 14px; border-top: 1px solid #E2CFA6; font-family: Helvetica, Arial, sans-serif; font-size: 9px; font-weight: 700; letter-spacing: 1.6px; text-transform: uppercase; color: #6B5545; }
  @media print { body { padding: 0; background: #fff; } .sheet { border: none; box-shadow: none; padding: 0; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">BORDERO</div>
        <div class="brand-sub">Bibliothèque vivante · Relais partenaires</div>
      </div>
      <div class="doc">
        <div class="doc-label">Facture</div>
        <div class="doc-ref">${reference}</div>
        <div class="doc-date">Émise le ${date}</div>
      </div>
    </div>

    <div class="rule"></div>

    <h1>Facture d’achat</h1>
    <p class="lead">Merci d’avoir confié ce livre au voyage Bordero. Cette facture tient lieu de justificatif d’achat et de retrait.</p>

    <div class="grid">
      <div class="box">
        <div class="box-title">Facturé à</div>
        <p>${lecteur || 'Lecteur Bordero'}</p>
      </div>
      <div class="box">
        <div class="box-title">Livraison</div>
        <p>${destination}<br>Mode : ${mode}</p>
      </div>
    </div>

    <table>
      <thead>
        <tr><th>Désignation</th><th class="num">Montant</th></tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <div class="item-title">${livre}</div>
            <div class="item-meta">${auteur ? `${auteur} · ` : ''}Réf. ${reference}</div>
          </td>
          <td class="num">${euros(total)}</td>
        </tr>
      </tbody>
    </table>

    <div class="total">
      <span class="total-label">Total réglé</span>
      <span class="total-value">${euros(total)}</span>
    </div>

    <p class="note">Paiement reçu. Aucun montant restant dû. Conservez cette facture : elle peut être demandée lors du retrait du livre en point relais.</p>

    <div class="foot">
      <span>Bordero · bordero.base44.app</span>
      <span>${reference}</span>
    </div>
  </div>
</body>
</html>`;
}

export default function CommandeFactureModal({ commande, onClose }) {
  if (!commande) return null;
  const current = activeIndex(commande.statut);

  const downloadFacture = () => {
    const blob = new Blob([factureHtml(commande)], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `facture-bordero-${commande.facture_reference || commande.id}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(26,16,8,0.62)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 520, maxHeight: '88vh', overflowY: 'auto', background: 'var(--creme)', padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 16 }}>
          <div>
            <div style={EYEBROW}>Suivi & facture</div>
            <div className="bordero-title" style={{ fontSize: 20, lineHeight: 1.2, marginTop: 4 }}>{commande.livre_titre}</div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fermer"
            style={{ background: 'none', border: 'none', fontSize: 20, color: 'var(--bordeaux)', cursor: 'pointer' }}
          >✕</button>
        </div>

        <div style={{ ...PAPER, padding: 16, marginBottom: 14 }}>
          <div style={{ ...EYEBROW, marginBottom: 10 }}>Acheminement</div>
          {STEPS.map((step, index) => {
            const done = index <= current;
            return (
              <div key={step.key} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: index === STEPS.length - 1 ? 0 : 10 }}>
                <span style={{ width: 10, height: 10, borderRadius: 999, background: done ? 'var(--bordeaux)' : 'rgba(110,30,46,0.18)', flexShrink: 0 }} />
                <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 12, fontWeight: done ? 700 : 400, color: done ? 'var(--encre)' : 'var(--encre-douce)' }}>{step.label}</span>
              </div>
            );
          })}
        </div>

        <div className="bordero-note" data-tone="valide" style={{ marginBottom: 14 }}>
          Génération de facture et suivi activés. Mode choisi : {commande.suivi_facturation_mode === 'email' ? 'e-mail uniquement' : "via l'application"}.
        </div>

        <BorderoSecurityPass commande={commande} />

        <div style={{ ...PAPER, padding: 14, marginBottom: 14 }}>
          <div style={{ ...EYEBROW, marginBottom: 6 }}>Facture</div>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 16, fontWeight: 700, color: 'var(--bordeaux)' }}>
            {commande.facture_reference || commande.id}
          </div>
          <div className="bordero-copy" style={{ fontSize: 13, marginTop: 4 }}>
            Total {euros(commande.montant_paye)} · {commande.zone_nom || 'Destination à confirmer'}
          </div>
        </div>

        <CouponButton onClick={downloadFacture} className="w-full py-3">Télécharger la facture</CouponButton>
      </div>
    </div>
  );
}
