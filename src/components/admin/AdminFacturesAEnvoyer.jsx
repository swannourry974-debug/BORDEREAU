import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';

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

const PILL = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '3px 9px',
  borderRadius: 999,
  border: '1px solid var(--bordero-line-strong)',
  fontFamily: "'Inter', sans-serif",
  fontSize: 9,
  fontWeight: 700,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: 'var(--bordeaux)',
};

const STATUTS_FACTURABLES = ['payee', 'en_preparation', 'en_transit', 'au_relais', 'livree', 'litige'];

const euros = (value) => `${Number(value || 0).toFixed(2).replace('.', ',')} €`;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('fr-FR') : '—');

function factureAEnvoyer(commande) {
  return Boolean(commande.facture_reference)
    && !commande.facture_envoyee_le
    && STATUTS_FACTURABLES.includes(commande.statut);
}

export default function AdminFacturesAEnvoyer() {
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [sending, setSending] = useState(false);
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState('');

  const load = async () => {
    setLoading(true);
    setErreur('');
    try {
      const rows = await base44.entities.Commande.list('-created_date', 300);
      setCommandes(rows || []);
    } catch (e) {
      setErreur(e?.message || 'Chargement impossible.');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const aEnvoyer = useMemo(
    () => commandes
      .filter(factureAEnvoyer)
      .sort((a, b) => new Date(a.facture_emise_le || a.created_date || 0).getTime() - new Date(b.facture_emise_le || b.created_date || 0).getTime()),
    [commandes],
  );
  const envoyees = useMemo(
    () => commandes.filter(c => c.facture_envoyee_le).sort((a, b) => new Date(b.facture_envoyee_le).getTime() - new Date(a.facture_envoyee_le).getTime()),
    [commandes],
  );
  const echecs = useMemo(() => commandes.filter(c => c.facture_envoi_statut === 'echec'), [commandes]);
  const toutesSelectionnees = aEnvoyer.length > 0 && selected.length === aEnvoyer.length;

  const toggle = (id) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleTout = () => {
    setSelected(toutesSelectionnees ? [] : aEnvoyer.map(c => c.id));
  };

  const envoyer = async () => {
    if (!selected.length || sending) return;
    setSending(true);
    setResultat(null);
    setErreur('');
    try {
      const res = await base44.functions.invoke('envoyerFactureCommande', { commande_ids: selected });
      const data = res?.data || res || {};
      if (data.error) {
        setErreur(data.error);
      } else {
        setResultat({ envoyees: data.envoyees || 0, echecs: data.echecs || 0 });
        setSelected([]);
        await load();
      }
    } catch (e) {
      setErreur(e?.message || 'Envoi impossible.');
    }
    setSending(false);
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ ...PAPER, padding: '18px 20px' }}>
        <div style={EYEBROW}>Facturation · Envoi par e-mail</div>
        <h2 className="bordero-title" style={{ fontSize: 24, lineHeight: 1.15, margin: '6px 0 4px' }}>Factures à envoyer</h2>
        <p className="bordero-copy" style={{ fontSize: 14, fontStyle: 'italic', margin: 0 }}>
          Chaque achat validé entre ici automatiquement dès que sa facture est générée. L’envoi part du serveur, avec le modèle Facture Bordero.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <span style={{ ...PILL, borderColor: 'var(--bordeaux)' }}>{aEnvoyer.length} à envoyer</span>
          <span style={{ ...PILL, borderColor: 'var(--statut-valide)', color: 'var(--statut-valide)' }}>{envoyees.length} envoyées</span>
          {echecs.length > 0 && (
            <span style={{ ...PILL, borderColor: 'var(--statut-alerte)', color: 'var(--statut-alerte)' }}>{echecs.length} en échec</span>
          )}
        </div>
      </div>

      <div style={{ ...PAPER, padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <button
            type="button"
            onClick={toggleTout}
            disabled={!aEnvoyer.length}
            className="bordero-action-secondary px-4 py-3 text-xs"
            style={{ minHeight: 44 }}
          >
            {toutesSelectionnees ? 'Tout désélectionner' : 'Tout sélectionner'}
          </button>
          <button
            type="button"
            onClick={envoyer}
            disabled={!selected.length || sending}
            className="bordero-action-primary px-4 py-3 text-xs"
            style={{ minHeight: 44, opacity: selected.length && !sending ? 1 : 0.55 }}
          >
            {sending ? 'Envoi en cours…' : selected.length ? `Envoyer ${selected.length} facture${selected.length > 1 ? 's' : ''}` : 'Envoyer les factures'}
          </button>
        </div>

        {resultat && (
          <div className="bordero-note" data-tone={resultat.echecs ? 'attente' : 'valide'} style={{ marginTop: 12 }}>
            {resultat.envoyees} facture{resultat.envoyees > 1 ? 's' : ''} envoyée{resultat.envoyees > 1 ? 's' : ''}
            {resultat.echecs ? ` · ${resultat.echecs} en échec, à réessayer.` : '.'}
          </div>
        )}
        {erreur && (
          <div className="bordero-note" data-tone="alerte" style={{ marginTop: 12 }}>{erreur}</div>
        )}
      </div>

      <div style={{ ...PAPER, padding: 16 }}>
        <div style={{ ...EYEBROW, marginBottom: 10 }}>File d’envoi</div>
        <div style={{ height: 1, marginBottom: 10, background: 'linear-gradient(90deg, var(--bordero-line-strong), transparent)' }} />

        {loading ? (
          <div className="bordero-copy" style={{ textAlign: 'center', fontStyle: 'italic', padding: '18px 0' }}>Chargement des factures…</div>
        ) : aEnvoyer.length === 0 ? (
          <div className="bordero-note" style={{ textAlign: 'center' }}>
            Aucune facture en attente. Les achats validés apparaîtront ici automatiquement.
          </div>
        ) : (
          <div className="space-y-2">
            {aEnvoyer.map(commande => {
              const actif = selected.includes(commande.id);
              return (
                <label
                  key={commande.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 14px',
                    background: actif ? 'var(--bordero-surface)' : 'transparent',
                    border: `1px solid ${actif ? 'var(--bordero-line-strong)' : 'var(--bordero-line)'}`,
                    borderRadius: 'var(--bordero-radius-sm)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={actif}
                    onChange={() => toggle(commande.id)}
                    aria-label={`Sélectionner la facture ${commande.facture_reference || commande.id}`}
                    style={{ width: 20, height: 20, flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="bordero-title" style={{ fontSize: 14, lineHeight: 1.25, color: 'var(--encre)' }}>
                      {commande.livre_titre || 'Livre Bordero'}
                    </div>
                    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, color: 'var(--encre-douce)', marginTop: 3 }}>
                      {commande.facture_reference} · {commande.lecteur_email} · émise le {formatDate(commande.facture_emise_le || commande.created_date)}
                    </div>
                  </div>
                  <span style={{ ...PILL, borderColor: 'var(--bordero-line-strong)' }}>{euros(commande.montant_paye)}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {envoyees.length > 0 && (
        <div style={{ ...PAPER, padding: 16 }}>
          <div style={{ ...EYEBROW, marginBottom: 8 }}>Derniers envois</div>
          {envoyees.slice(0, 5).map(commande => (
            <div
              key={commande.id}
              style={{
                display: 'flex', justifyContent: 'space-between', gap: 12,
                padding: '8px 0', borderBottom: '1px dashed rgba(110,30,46,0.16)',
                fontFamily: "'Inter', sans-serif", fontSize: 11, color: 'var(--encre-douce)',
              }}
            >
              <span>{commande.livre_titre || 'Livre'} · {commande.facture_reference}</span>
              <span style={{ color: 'var(--statut-valide)', fontWeight: 700 }}>{formatDate(commande.facture_envoyee_le)}</span>
            </div>
          ))}
        </div>
      )}

      {echecs.length > 0 && (
        <div style={{ ...PAPER, padding: 16 }}>
          <div style={{ ...EYEBROW, marginBottom: 8, color: 'var(--statut-alerte)' }}>Échecs à reprendre</div>
          {echecs.slice(0, 5).map(commande => (
            <div
              key={commande.id}
              style={{
                padding: '8px 0', borderBottom: '1px dashed rgba(110,30,46,0.16)',
                fontFamily: "'Inter', sans-serif", fontSize: 11, color: 'var(--encre-douce)',
              }}
            >
              <strong style={{ color: 'var(--encre)' }}>{commande.livre_titre || 'Livre'}</strong> · {commande.facture_reference}
              <div style={{ marginTop: 2, color: 'var(--statut-alerte)' }}>{commande.facture_envoi_erreur || 'Envoi impossible'}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
