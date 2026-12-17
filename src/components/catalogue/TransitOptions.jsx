import React from 'react';
import { useLang } from '@/lib/LangContext';

const OPTIONS = [
  {
    id: 'express',
    icon: '✈️',
    nameKey: 'cat_transit_express_name',
    detailKey: 'cat_transit_express_detail',
    badgeKey: 'cat_transit_full_price',
    badgeClass: 'border-sepia text-sepia',
  },
  {
    id: 'collecte',
    icon: '📦',
    nameKey: 'cat_transit_collecte_name',
    detailKey: 'cat_transit_collecte_detail',
    badgeKey: 'cat_transit_up_to_discount',
    badgeClass: 'border-bordeaux text-bordeaux',
  },
];

export default function TransitOptions({ selected, onSelect }) {
  const { t } = useLang();
  return (
    <div className="flex flex-col gap-[10px] mb-5">
      {OPTIONS.map((opt) => (
        <div
          key={opt.id}
          onClick={() => onSelect(opt.id)}
          className={`bg-papier p-[14px] px-4 cursor-pointer transition-all flex items-center gap-[14px] ${
            selected === opt.id
              ? 'border-[1.5px] border-solid border-bordeaux bg-bordeaux/[0.03]'
              : 'border-[1.5px] border-dashed border-foreground/30 hover:border-foreground/50'
          }`}
        >
          <span className="text-[28px]">{opt.icon}</span>
          <div className="flex-1">
            <div className="text-[13px] tracking-[1px] uppercase font-typewriter mb-[3px]">{t(opt.nameKey)}</div>
            <div className="text-[11px] text-encre italic font-fell">{t(opt.detailKey)}</div>
          </div>
          <span className={`text-[9px] tracking-[1px] uppercase px-2 py-[3px] border border-dashed ${opt.badgeClass}`}>
            {t(opt.badgeKey)}
          </span>
        </div>
      ))}
    </div>
  );
}
