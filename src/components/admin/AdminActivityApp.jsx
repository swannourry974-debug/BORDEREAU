import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

const Card = ({ title, value, sub }) => (
  <div style={{ background: 'var(--papier)', border: '1px solid hsl(var(--border))', padding: 16 }}>
    <div className="font-special" style={{ fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--sepia)' }}>{title}</div>
    <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--bordeaux)', marginTop: 6 }}>{value}</div>
    <div className="font-fell" style={{ fontSize: 12, fontStyle: 'italic', color: 'rgba(26,16,8,0.55)' }}>{sub}</div>
  </div>
);

export default function AdminActivityApp() {
  const { t } = useLang();
  const [commandes, setCommandes] = useState([]);
  const [relais, setRelais] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      base44.entities.Commande.list('-updated_date', 300),
      base44.entities.PointRelais.list('-updated_date', 200),
    ]).then(([c, r]) => { setCommandes(c || []); setRelais(r || []); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ padding: 24 }}>{t('adm_activity_loading')}</div>;

  const today = new Date().toISOString().slice(0, 10);
  const ventesJour = commandes.filter(c => c.created_date?.slice(0, 10) === today);
  const retirees = commandes.filter(c => c.statut === 'livree').length;
  const disponibles = commandes.filter(c => ['au_relais', 'livree'].includes(c.statut)).length;
  const tauxRetrait = disponibles ? Math.round((retirees / disponibles) * 100) : 0;
  const villes = commandes.reduce((acc, c) => { const v = c.zone_nom || t('adm_unclassified'); acc[v] = (acc[v] || 0) + 1; return acc; }, {});
  const villePhare = Object.entries(villes).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
  const printQueue = commandes.filter(c => ['payee', 'en_transit'].includes(c.statut)).slice(0, 8);
  const visuels = commandes.filter(c => c.qr_code_depot || c.facture_reference).length;
  const factures = commandes.filter(c => c.facture_reference || c.facture_url).length;

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div>
        <h2 className="font-special" style={{ fontSize: 20, letterSpacing: 3, color: 'var(--bordeaux)', textTransform: 'uppercase' }}>{t('adm_activity_title')}</h2>
        <p className="font-fell" style={{ fontStyle: 'italic', color: 'rgba(26,16,8,0.6)' }}>{t('adm_activity_subtitle')}</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <Card title={t('adm_activity_sales_today')} value={ventesJour.length} sub={`${ventesJour.reduce((s, c) => s + (c.montant_paye || 0), 0).toFixed(2)} €`} />
        <Card title={t('adm_activity_pickup_rate')} value={`${tauxRetrait}%`} sub={t('adm_activity_picked_count', { picked: retirees, total: disponibles || 0 })} />
        <Card title={t('adm_activity_top_city')} value={villePhare} sub={t('adm_activity_top_city_sub')} />
        <Card title={t('adm_activity_active_relays')} value={relais.filter(r => r.actif && r.validation_admin === 'valide').length} sub={t('adm_activity_active_relays_sub')} />
      </div>
      <section style={{ background: 'var(--papier)', border: '1px solid hsl(var(--border))', padding: 18 }}>
        <h3 style={{ marginBottom: 12, fontWeight: 800 }}>{t('adm_activity_print_queue')}</h3>
        {printQueue.length === 0 ? <p>{t('adm_activity_no_print')}</p> : printQueue.map(c => <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px dashed hsl(var(--border))' }}><span>{c.livre_titre || t('adm_book')} · {c.zone_nom || t('adm_zone')}</span><strong>{c.qr_code_depot || c.facture_reference || t('adm_visual_to_generate')}</strong></div>)}
      </section>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        <Card title={t('adm_activity_unique_visuals')} value={visuels} sub={t('adm_activity_unique_visuals_sub')} />
        <Card title={t('adm_activity_billing')} value={factures} sub={t('adm_activity_billing_sub')} />
        <Card title={t('adm_activity_targeted_notifs')} value={Object.keys(villes).length} sub={t('adm_activity_targeted_notifs_sub')} />
      </div>
    </div>
  );
}
