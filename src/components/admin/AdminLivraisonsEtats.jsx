import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

const STATES = [
  ['payee', 'adm_state_preparing'],
  ['en_transit', 'adm_state_transit'],
  ['au_relais', 'adm_state_relay'],
  ['livree', 'adm_status_picked_up'],
];

export default function AdminLivraisonsEtats() {
  const { t } = useLang();
  const [commandes, setCommandes] = useState([]);
  useEffect(() => { base44.entities.Commande.list('-updated_date', 500).then(setCommandes); }, []);

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <h2 className="font-special" style={{ fontSize: 20, letterSpacing: 3, color: 'var(--bordeaux)', textTransform: 'uppercase' }}>{t('adm_livraisons_title')}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        {STATES.map(([id, labelKey]) => <div key={id} style={{ background: 'var(--papier)', border: '1px solid hsl(var(--border))', padding: 16 }}><div style={{ fontSize: 28, fontWeight: 800, color: 'var(--bordeaux)' }}>{commandes.filter(c => c.statut === id).length}</div><div>{t(labelKey)}</div></div>)}
      </div>
      <div style={{ background: 'var(--papier)', border: '1px solid hsl(var(--border))', padding: 16 }}>
        {commandes.filter(c => STATES.some(([id]) => id === c.statut)).slice(0, 20).map(c => <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px dashed hsl(var(--border))' }}><span>{c.livre_titre || t('adm_book')} · {c.zone_nom || t('adm_zone')}</span><strong>{t(STATES.find(([id]) => id === c.statut)?.[1])}</strong></div>)}
      </div>
    </div>
  );
}
