import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

export default function AdminLitiges() {
  const { t } = useLang();
  const [items, setItems] = useState([]);

  const ACTIONS = [
    { labelKey: 'adm_litige_action_validated', changes: { statut: 'livree', validation_admin: 'validee', admin_notes: 'Litige validé par l’administrateur.' } },
    { labelKey: 'adm_litige_action_relay', changes: { statut: 'au_relais', validation_admin: 'validee', admin_notes: 'Dossier transmis en point relais.' } },
    { labelKey: 'adm_litige_action_pending', changes: { statut: 'litige', validation_admin: 'en_attente', admin_notes: 'Litige maintenu en attente.' } },
    { labelKey: 'adm_litige_action_cancel', changes: { statut: 'annulee', validation_admin: 'rejetee', admin_notes: 'Commande annulée depuis le tableau litiges.' } },
  ];

  const load = async () => {
    const commandes = await base44.entities.Commande.list('-updated_date', 500);
    const today = new Date().toISOString().slice(0, 10);
    setItems((commandes || []).filter(c => c.statut === 'litige' || c.statut === 'annulee' || (c.statut === 'au_relais' && c.date_limite_collecte && c.date_limite_collecte < today) || c.admin_notes));
  };

  useEffect(() => { load(); }, []);

  const updateLitige = async (commande, changes) => {
    await base44.entities.Commande.update(commande.id, changes);
    await load();
  };

  const deleteLitige = async (commande) => {
    await base44.entities.Commande.delete(commande.id);
    await load();
  };

  const buttonStyle = {
    background: 'var(--cta-orange)',
    color: 'var(--cta-foreground)',
    border: 'none',
    padding: '8px 10px',
    fontFamily: 'Inter, sans-serif',
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    cursor: 'pointer'
  };

  return (
    <div>
      <h2 className="font-special" style={{ fontSize: 20, letterSpacing: 3, color: 'var(--bordeaux)', textTransform: 'uppercase', marginBottom: 14 }}>{t('adm_litiges_title')}</h2>
      <div style={{ display: 'grid', gap: 12 }}>
        {items.map(c => (
          <div key={c.id} style={{ background: 'var(--papier)', border: '1px solid hsl(var(--border))', padding: 16 }}>
            <strong>{c.livre_titre || t('adm_book')}</strong>
            <div style={{ color: 'rgba(26,16,8,0.65)', marginTop: 4 }}>{c.zone_nom || t('adm_zone')} · {c.statut?.replace(/_/g, ' ')} · {t('adm_reader')} {c.lecteur_email || '?'}</div>
            <div style={{ marginTop: 8, color: 'var(--bordeaux)' }}>{c.admin_notes || (c.date_limite_collecte ? t('adm_litige_late_pickup') : t('adm_litige_anomaly'))}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
              {ACTIONS.map(action => <button key={action.labelKey} onClick={() => updateLitige(c, action.changes)} style={buttonStyle}>{t(action.labelKey)}</button>)}
              <button onClick={() => deleteLitige(c)} style={{ ...buttonStyle, background: '#800020' }}>{t('adm_delete')}</button>
            </div>
          </div>
        ))}
        {items.length === 0 && <div style={{ background: 'var(--papier)', border: '1px solid hsl(var(--border))', padding: 20 }}>{t('adm_litiges_empty')}</div>}
      </div>
    </div>
  );
}
