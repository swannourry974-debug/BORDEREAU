import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

function AlertSection({ title, items, empty }) {
  return (
    <div className="bg-papier border border-encre/20 p-4">
      <div className="text-[11px] tracking-[2px] uppercase text-bordeaux font-special mb-3">{title}</div>
      {items.length === 0 ? (
        <div className="text-[13px] italic text-encre/45">{empty}</div>
      ) : items.map(item => (
        <div key={item.id} className="border-t border-encre/10 py-3 first:border-t-0">
          <div className="font-bold text-[14px] text-encre">{item.title}</div>
          <div className="text-[12px] text-encre/60 mt-1">{item.meta}</div>
          <div className="text-[10px] tracking-[1.5px] uppercase text-bordeaux mt-2">{item.badge}</div>
        </div>
      ))}
    </div>
  );
}

export default function AgentBordeurNotifications() {
  const { t } = useLang();
  const [data, setData] = useState({ commandes: [], missions: [], relais: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      base44.entities.Commande.list('-updated_date', 120),
      base44.entities.MissionVoyageur.list('-updated_date', 120),
      base44.entities.PointRelais.list('-updated_date', 80),
    ]).then(([commandes, missions, relais]) => {
      setData({ commandes: commandes || [], missions: missions || [], relais: relais || [] });
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-center py-10 italic text-encre/50">{t('adm_agent_loading')}</div>;

  const achats = data.commandes.filter(c => ['en_attente_paiement', 'payee'].includes(c.statut)).slice(0, 8).map(c => ({
    id: c.id,
    title: c.livre_titre || t('adm_agent_untitled_order'),
    meta: `${c.lecteur_email || t('adm_agent_unknown_reader')} · ${c.zone_nom || t('adm_agent_destination')}`,
    badge: t('adm_agent_purchase_badge', { status: c.statut?.replace(/_/g, ' ') || t('adm_agent_new') }),
  }));
  const livraisons = data.commandes.filter(c => ['en_transit', 'au_relais', 'litige'].includes(c.statut)).slice(0, 8).map(c => ({
    id: c.id,
    title: c.livre_titre || t('adm_agent_delivery_title'),
    meta: `${c.voyageur_email || t('adm_agent_traveler_todo')} · ${c.point_relais_id ? t('adm_agent_relay_assigned') : t('adm_agent_relay_todo')}`,
    badge: t('adm_agent_delivery_badge', { status: c.statut?.replace(/_/g, ' ') || '' }),
  }));
  const priorites = data.commandes.filter(c => !c.voyageur_email || c.validation_admin === 'en_attente' || c.statut === 'payee').slice(0, 8).map(c => ({
    id: c.id,
    title: c.livre_titre || t('adm_agent_priority_shipment'),
    meta: `${c.mode_livraison || t('adm_agent_unknown_mode')} · ${c.zone_nom || t('adm_agent_unknown_zone')}`,
    badge: !c.voyageur_email ? t('adm_agent_assign_priority') : t('adm_agent_watch'),
  }));

  return (
    <div>
      <div className="bg-bordeaux text-creme p-5 mb-5">
        <div className="text-[10px] tracking-[3px] uppercase opacity-70 font-special">{t('adm_agent_eyebrow')}</div>
        <h2 className="text-[22px] font-bold mt-1">{t('adm_agent_title')}</h2>
        <p className="text-[13px] opacity-75 mt-1">{t('adm_agent_subtitle')}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <AlertSection title={t('adm_agent_recent_purchases')} items={achats} empty={t('adm_agent_no_purchases')} />
        <AlertSection title={t('adm_agent_deliveries')} items={livraisons} empty={t('adm_agent_no_deliveries')} />
        <AlertSection title={t('adm_agent_priorities')} items={priorites} empty={t('adm_agent_no_priorities')} />
      </div>
    </div>
  );
}
