import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { COLLECTE_MAX_KG, formatKg, getOrderWeightKg } from '@/components/collecte/collecteUtils';
import { useLang } from '@/lib/LangContext';

const MALLE_STATUS = {
  en_preparation: 'adm_malle_status_prep',
  en_transit: 'adm_malle_status_transit',
  arrivee_relais: 'adm_malle_status_arrived',
};

export default function AdminCommandesCollectif() {
  const { t, locale } = useLang();
  const [commandes, setCommandes] = useState([]);
  const [malles, setMalles] = useState([]);
  const [relais, setRelais] = useState([]);
  const [campagnes, setCampagnes] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [message, setMessage] = useState('');

  const load = async () => {
    const [orders, trunks, relays, campaigns] = await Promise.all([
      base44.entities.Commande.filter({ mode_livraison: 'collectif' }, '-created_date', 500),
      base44.entities.MalleCollecte.list('-updated_date', 250),
      base44.entities.PointRelais.list('-updated_date', 250),
      base44.entities.CampagnePromoCollecte.list('-updated_date', 250).catch(() => []),
    ]);
    setCommandes(orders || []);
    setMalles(trunks || []);
    setRelais(relays || []);
    setCampagnes(campaigns || []);
  };

  useEffect(() => { load(); }, []);

  const relayById = useMemo(() => Object.fromEntries(relais.map(r => [r.id, r])), [relais]);
  const activeCampaignByRelay = useMemo(() => Object.fromEntries(campagnes.filter(c => c.statut === 'active').map(c => [c.point_relais_id, c])), [campagnes]);
  const activeOrders = commandes.filter(c => !['annulee', 'livree'].includes(c.statut));
  const unassignedGroups = activeOrders.filter(c => c.statut === 'payee' && !c.malle_id).reduce((acc, c) => {
    const key = c.point_relais_id || 'sans_relais';
    acc[key] = acc[key] || [];
    acc[key].push(c);
    return acc;
  }, {});

  const ordersForMalle = (malleId) => activeOrders.filter(c => c.malle_id === malleId);
  const poids = (items) => Math.round(items.reduce((s, c) => s + getOrderWeightKg(c), 0) * 100) / 100;

  const createOrFillMalle = async (relayId) => {
    if (!relayId || relayId === 'sans_relais') {
      setMessage(t('adm_collecte_msg_no_relay'));
      return;
    }
    const res = await base44.functions.invoke('grouperCollectePayee', { point_relais_id: relayId });
    const result = res.data?.result || {};
    setMessage(result.created ? t('adm_collecte_msg_boxes_created', { n: result.created }) : t('adm_collecte_msg_threshold'));
    await load();
  };

  const saveMalle = async (malle) => {
    const draft = drafts[malle.id] || {};
    await base44.entities.MalleCollecte.update(malle.id, {
      transporteur_assigne: draft.transporteur_assigne ?? malle.transporteur_assigne ?? '',
      reference_suivi: draft.reference_suivi ?? malle.reference_suivi ?? '',
      notes_admin: draft.notes_admin ?? malle.notes_admin ?? '',
    });
    setMessage(t('adm_collecte_msg_carrier_saved'));
    await load();
  };

  const closeMalle = async (malle) => {
    await base44.functions.invoke('fermerMalleCollecte', { malleId: malle.id });
    setMessage(t('adm_collecte_msg_closed'));
    await load();
  };

  const moveMalle = async (malle, status) => {
    const items = ordersForMalle(malle.id);
    const orderStatus = status === 'arrivee_relais' ? 'au_relais' : 'en_transit';
    const now = new Date().toISOString();
    await base44.entities.MalleCollecte.update(malle.id, {
      statut: status,
      date_depart: status === 'en_transit' ? now : malle.date_depart,
      date_arrivee_relais: status === 'arrivee_relais' ? now : malle.date_arrivee_relais,
    });
    if (items.length) {
      await base44.entities.Commande.bulkUpdate(items.map(c => ({
        id: c.id,
        statut: orderStatus,
        transporteur_assigne: malle.transporteur_assigne || '',
        reference_suivi_collecte: malle.reference_suivi || '',
        date_arrivee_relais: status === 'arrivee_relais' ? now : c.date_arrivee_relais,
      })));
    }
    setMessage(status === 'arrivee_relais' ? t('adm_collecte_msg_arrived') : t('adm_collecte_msg_transit'));
    await load();
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div>
        <h2 className="font-special" style={{ fontSize: 20, letterSpacing: 3, color: 'var(--bordeaux)', textTransform: 'uppercase' }}>{t('adm_collecte_title')}</h2>
        <p className="font-fell" style={{ fontStyle: 'italic', fontSize: 13, color: 'rgba(26,16,8,0.55)', marginTop: 4 }}>{t('adm_collecte_desc')}</p>
      </div>

      {message && <div style={{ background: 'rgba(45,106,45,0.08)', border: '1px solid #2d6a2d', color: '#2d6a2d', padding: 12, fontSize: 12 }}>{message}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
        <div style={{ background: 'var(--papier)', border: '1px solid hsl(var(--border))', padding: 16 }}>{t('adm_collecte_stat_orders')}<br /><strong style={{ fontSize: 28, color: 'var(--bordeaux)' }}>{commandes.length}</strong></div>
        <div style={{ background: 'var(--papier)', border: '1px solid hsl(var(--border))', padding: 16 }}>{t('adm_collecte_stat_open')}<br /><strong style={{ fontSize: 28, color: 'var(--bordeaux)' }}>{malles.filter(m => m.statut === 'en_preparation').length}</strong></div>
        <div style={{ background: 'var(--papier)', border: '1px solid hsl(var(--border))', padding: 16 }}>{t('adm_collecte_stat_waiting')}<br /><strong style={{ fontSize: 28, color: 'var(--bordeaux)' }}>{activeOrders.filter(c => c.statut === 'payee' && !c.malle_id).length}</strong></div>
      </div>

      {Object.entries(unassignedGroups).map(([relayId, items]) => {
        const progress = Math.min(items.length, 40);
        const campaign = activeCampaignByRelay[relayId];
        return (
          <div key={relayId} style={{ background: 'var(--papier)', border: items.length >= 40 ? '1.5px solid #2d6a2d' : '1px dashed var(--bordeaux)', padding: 16 }}>
            <div className="font-special" style={{ fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--bordeaux)', marginBottom: 8 }}>{relayById[relayId]?.nom || t('adm_collecte_relay_unassigned')} · {t('adm_collecte_progress', { n: items.length, kg: formatKg(poids(items), locale) })}</div>
            <div style={{ height: 9, background: 'rgba(128,0,32,0.08)', border: '1px solid rgba(128,0,32,0.18)', overflow: 'hidden', marginBottom: 10 }}><div style={{ width: `${(progress / 40) * 100}%`, height: '100%', background: items.length >= 40 ? '#2d6a2d' : 'linear-gradient(90deg, #C8A165, #C2410C)' }} /></div>
            {campaign && <div style={{ background: '#fff7ed', border: '1px solid rgba(194,65,12,0.35)', padding: 10, marginBottom: 10, fontSize: 12, color: 'var(--encre)' }}><strong style={{ color: 'var(--cta-orange)' }}>{t('adm_collecte_code_partenaria', { code: campaign.code })}</strong> · {t('adm_collecte_share', { amount: Number(campaign.montant_reduction || 0).toFixed(0) })}</div>}
            <button disabled={items.length < 40 || relayId === 'sans_relais'} onClick={() => createOrFillMalle(relayId)} style={{ background: items.length >= 40 ? 'var(--cta-orange)' : 'rgba(26,16,8,0.12)', color: items.length >= 40 ? 'var(--cta-foreground)' : 'rgba(26,16,8,0.45)', border: 'none', padding: '11px 14px', fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', cursor: items.length >= 40 ? 'pointer' : 'not-allowed' }}>{items.length >= 40 ? t('adm_collecte_create_box') : t('adm_collecte_missing_books', { n: 40 - progress })}</button>
          </div>
        );
      })}

      {malles.map(malle => {
        const items = ordersForMalle(malle.id);
        const totalKg = poids(items);
        const percent = Math.min((totalKg / COLLECTE_MAX_KG) * 100, 100);
        return (
          <div key={malle.id} style={{ background: 'var(--papier)', border: '1.5px solid hsl(var(--border))', padding: 16, boxShadow: '4px 4px 0 rgba(128,0,32,0.10)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
              <div>
                <div className="font-special" style={{ fontSize: 13, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--bordeaux)' }}>{malle.point_relais_nom || relayById[malle.point_relais_id]?.nom || t('adm_collecte_relay_default')}</div>
                <div className="font-fell" style={{ fontSize: 13, fontStyle: 'italic', color: 'rgba(26,16,8,0.58)', marginTop: 3 }}>{t('adm_collecte_malle_info', { current: items.length, max: malle.capacite_commandes || 40, kg: formatKg(totalKg, locale), status: MALLE_STATUS[malle.statut] ? t(MALLE_STATUS[malle.statut]) : malle.statut })}{malle.numero_carton ? ` · ${malle.numero_carton}` : ''}</div>
              </div>
              <strong style={{ color: percent >= 100 ? '#2d6a2d' : 'var(--bordeaux)' }}>{Math.round(percent)}%</strong>
            </div>
            <div style={{ height: 10, background: 'rgba(128,0,32,0.08)', border: '1px solid rgba(128,0,32,0.18)', overflow: 'hidden', marginBottom: 12 }}><div style={{ width: `${percent}%`, height: '100%', background: 'linear-gradient(90deg, #C8A165, #C2410C)' }} /></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 12 }}>
              <input value={drafts[malle.id]?.transporteur_assigne ?? malle.transporteur_assigne ?? ''} onChange={(e) => setDrafts(prev => ({ ...prev, [malle.id]: { ...(prev[malle.id] || {}), transporteur_assigne: e.target.value } }))} placeholder={t('adm_collecte_carrier_placeholder')} style={{ background: 'var(--creme)', border: '1px solid rgba(26,16,8,0.25)', padding: '9px 10px', fontSize: 12 }} />
              <input value={drafts[malle.id]?.reference_suivi ?? malle.reference_suivi ?? ''} onChange={(e) => setDrafts(prev => ({ ...prev, [malle.id]: { ...(prev[malle.id] || {}), reference_suivi: e.target.value } }))} placeholder={t('adm_collecte_tracking_placeholder')} style={{ background: 'var(--creme)', border: '1px solid rgba(26,16,8,0.25)', padding: '9px 10px', fontSize: 12 }} />
              <button onClick={() => saveMalle(malle)} style={{ background: 'transparent', color: 'var(--bordeaux)', border: '1px solid var(--bordeaux)', padding: '9px 10px', fontFamily: 'Inter, sans-serif', fontSize: 11, textTransform: 'uppercase' }}>{t('adm_collecte_save')}</button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <button onClick={() => closeMalle(malle)} style={{ background: 'var(--cta-orange)', color: 'var(--cta-foreground)', border: 'none', padding: '10px 12px', fontFamily: 'Inter, sans-serif', fontSize: 11, textTransform: 'uppercase' }}>{t('adm_collecte_close')}</button>
              <button onClick={() => moveMalle(malle, 'en_transit')} style={{ background: 'var(--bordeaux)', color: 'var(--creme)', border: 'none', padding: '10px 12px', fontFamily: 'Inter, sans-serif', fontSize: 11, textTransform: 'uppercase' }}>{t('adm_collecte_transit')}</button>
              <button onClick={() => moveMalle(malle, 'arrivee_relais')} style={{ background: '#2d6a2d', color: 'white', border: 'none', padding: '10px 12px', fontFamily: 'Inter, sans-serif', fontSize: 11, textTransform: 'uppercase' }}>{t('adm_collecte_arrived')}</button>
            </div>
            {items.map(c => (
              <div key={c.id} style={{ borderTop: '1px dashed rgba(26,16,8,0.14)', padding: '9px 0', fontSize: 12, display: 'grid', gridTemplateColumns: 'minmax(150px, 1.5fr) repeat(3, minmax(90px, 1fr))', gap: 8, alignItems: 'center' }}>
                <strong>{c.livre_titre || t('adm_book')}</strong>
                <span>{c.lecteur_nom || c.lecteur_email || t('adm_col_reader')}</span>
                <span>{t('adm_collecte_size', { value: c.format_livre_bordero || c.livre_type || t('adm_collecte_size_todo') })}</span>
                <span style={{ color: 'var(--bordeaux)', fontWeight: 700 }}>{Number(c.montant_paye || 0).toLocaleString(locale, { style: 'currency', currency: 'EUR' })}</span>
              </div>
            ))}
          </div>
        );
      })}

      {commandes.length === 0 && <div style={{ background: 'var(--papier)', border: '1px dashed hsl(var(--border))', padding: 24, textAlign: 'center', color: 'rgba(26,16,8,0.5)' }}>{t('adm_collecte_empty')}</div>}
    </div>
  );
}
