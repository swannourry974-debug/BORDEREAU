import React from 'react';
import { useLang } from '@/lib/LangContext';

export default function CollectePromoShareCard({ campaign }) {
  const { t } = useLang();
  if (!campaign) return null;
  return (
    <div className="mt-3 bg-[#fff7ed] border border-[#C2410C]/35 p-3 text-encre">
      <div className="font-typewriter text-[9px] uppercase tracking-[2px] text-[#C2410C] mb-1">{t('shr_collecte_relance')}</div>
      <div className="font-serif text-lg font-bold text-bordeaux tracking-wide">{campaign.code}</div>
      <p className="font-fell italic text-[12px] leading-relaxed text-foreground/65 mt-1">
        {campaign.message_partage || t('shr_collecte_partage_defaut', { relais: campaign.point_relais_nom || t('shr_collecte_ce_relais') })}
      </p>
      <div className="font-typewriter text-[9px] uppercase tracking-[1.5px] text-foreground/45 mt-2">
        {t('shr_collecte_remise', { n: Number(campaign.montant_reduction || 0).toFixed(0), count: campaign.nombre_commandes_attente || 0 })}
      </div>
    </div>
  );
}
