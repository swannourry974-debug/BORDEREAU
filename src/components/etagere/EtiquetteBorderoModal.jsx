import React from 'react';
import CouponButton from '@/components/shared/CouponButton';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

const codeColis = (commande) => commande?.visuel_bordero_code || commande?.visuel_bordero_serie || '';

function etiquetteHtml(commande) {
  const code = codeColis(commande) || '—';
  const image = commande.visuel_bordero_url || '';
  const format = commande.format_livre_bordero || '—';
  const titre = commande.livre_titre || 'Livre Bordero';
  const auteur = commande.livre_auteur || '';

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Étiquette ${esc(code)} — Bordero</title>
<style>
  @page { size: A6; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #E4D7BE; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .label { width: 105mm; height: 148mm; padding: 6mm; display: flex; flex-direction: column; background: #FFF8EA; border: 1.4mm solid #6E1E2E; font-family: Georgia, 'Times New Roman', serif; color: #1E1A18; }
  .top { display: flex; align-items: center; justify-content: space-between; }
  .brand { font-size: 5.2mm; font-weight: 700; letter-spacing: 2mm; color: #6E1E2E; }
  .format { font-family: Helvetica, Arial, sans-serif; font-size: 4mm; font-weight: 700; letter-spacing: 1mm; color: #6E1E2E; border: 0.5mm solid #6E1E2E; padding: 0.8mm 2.4mm; }
  .visual { margin-top: 4mm; height: 62mm; border: 0.5mm solid #C7A15A; overflow: hidden; background: #F7EEDC; }
  .visual img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .serie { margin-top: 4mm; font-family: Helvetica, Arial, sans-serif; font-size: 4mm; font-weight: 700; letter-spacing: 2mm; color: #6B5545; }
  .code { font-size: 12mm; font-weight: 700; line-height: 1; letter-spacing: 1mm; color: #6E1E2E; margin-top: 1.5mm; }
  .title { margin-top: 4mm; font-size: 4.4mm; font-weight: 700; line-height: 1.25; }
  .author { font-size: 3.6mm; font-style: italic; color: #6B5545; margin-top: 1mm; }
  .foot { margin-top: auto; padding-top: 3mm; border-top: 0.4mm dashed #C7A15A; font-family: Helvetica, Arial, sans-serif; font-size: 2.9mm; letter-spacing: 0.4mm; text-transform: uppercase; color: #6B5545; line-height: 1.6; }
</style>
</head>
<body>
  <div class="label">
    <div class="top"><span class="brand">BORDERO</span><span class="format">${esc(format)}</span></div>
    <div class="visual">${image ? `<img src="${esc(image)}" alt="">` : ''}</div>
    <div class="serie">${esc(commande.visuel_bordero_serie || 'SÉRIE')}</div>
    <div class="code">${esc(code)}</div>
    <div class="title">${esc(titre)}</div>
    ${auteur ? `<div class="author">${esc(auteur)}</div>` : ''}
    <div class="foot">Repérez le colis par ce code<br>Retrait sur code à 3 chiffres<br>Aucune donnée personnelle</div>
  </div>
</body>
</html>`;
}

function imprimer(html) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  const lancer = () => {
    try {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } finally {
      window.setTimeout(() => frame.remove(), 60000);
    }
  };
  if (doc.readyState === 'complete') window.setTimeout(lancer, 400);
  else frame.onload = () => window.setTimeout(lancer, 400);
}

const EYEBROW = {
  fontFamily: "'Inter', sans-serif",
  fontSize: 9,
  fontWeight: 800,
  letterSpacing: '0.22em',
  textTransform: 'uppercase',
  color: 'var(--encre-douce)',
};

export default function EtiquetteBorderoModal({ commande, onClose }) {
  if (!commande) return null;

  const code = codeColis(commande) || '—';
  const format = commande.format_livre_bordero || '—';
  const titre = commande.livre_titre || 'Livre Bordero';
  const auteur = commande.livre_auteur || '';

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 320, background: 'rgba(26,16,8,0.62)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 520, maxHeight: '88vh', overflowY: 'auto', background: 'var(--creme)', padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 16 }}>
          <div>
            <div style={EYEBROW}>Étiquette colis · A6</div>
            <div className="bordero-title" style={{ fontSize: 20, lineHeight: 1.2, marginTop: 4 }}>{code}</div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fermer"
            style={{ background: 'none', border: 'none', fontSize: 20, color: 'var(--bordeaux)', cursor: 'pointer' }}
          >✕</button>
        </div>

        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', marginBottom: 16 }}>
          <div style={{ width: 138, flexShrink: 0, background: '#FFF8EA', border: '2px solid var(--bordeaux)', padding: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 10, letterSpacing: 2, color: 'var(--bordeaux)' }}>BORDERO</span>
              <span style={{ fontFamily: "'Special Elite', monospace", fontSize: 8, border: '1px solid var(--bordeaux)', color: 'var(--bordeaux)', padding: '1px 4px' }}>{format}</span>
            </div>
            {commande.visuel_bordero_url ? (
              <img src={commande.visuel_bordero_url} alt="" style={{ width: '100%', height: 88, objectFit: 'cover', border: '1px solid #C7A15A', display: 'block' }} />
            ) : (
              <div style={{ width: '100%', height: 88, border: '1px dashed #C7A15A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Special Elite', monospace", fontSize: 9, color: 'var(--encre-douce)' }}>Visuel</div>
            )}
            <div style={{ fontFamily: "'Special Elite', monospace", fontSize: 9, letterSpacing: 1.5, color: 'var(--sepia)', marginTop: 6 }}>{commande.visuel_bordero_serie || 'SÉRIE'}</div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 15, lineHeight: 1.1, letterSpacing: 0.5, color: 'var(--bordeaux)', marginTop: 2 }}>{code}</div>
            <div style={{ fontFamily: "'IM Fell English', serif", fontSize: 10, lineHeight: 1.3, marginTop: 6 }}>{titre}</div>
            {auteur && <div style={{ fontFamily: "'IM Fell English', serif", fontStyle: 'italic', fontSize: 9, color: 'var(--sepia)', marginTop: 2 }}>{auteur}</div>}
          </div>
          <div>
            <div className="bordero-copy" style={{ fontSize: 13, lineHeight: 1.6 }}>
              À coller sur la couverture du livre. Le relais retrouve le colis par ce code, sans lire de nom ni d’adresse.
            </div>
            <div className="bordero-note" data-tone="valide" style={{ marginTop: 10 }}>
              Aucun nom, e-mail ou adresse n’est imprimé. Le retrait reste validé par le code à 3 chiffres et le QR sécurisé de l’application.
            </div>
          </div>
        </div>

        <CouponButton onClick={() => imprimer(etiquetteHtml(commande))} className="w-full py-3">Imprimer l’étiquette (A6)</CouponButton>
      </div>
    </div>
  );
}
