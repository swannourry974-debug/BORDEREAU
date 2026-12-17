import React from 'react';
import { AlertTriangle, BookOpen, PackageCheck, Store } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

/** @type {[string, string, string, any][]} */
const tiles = [
  ['adm_tile_transit', 'commandesTransit', 'adm_tile_transit_sub', PackageCheck],
  ['adm_tile_relay_books', 'livresRelais', 'adm_tile_relay_books_sub', BookOpen],
  ['adm_tile_relays_to_validate', 'relaisAttente', 'adm_tile_relays_to_validate_sub', Store],
  ['adm_tile_delays', 'retardsPenalites', 'adm_tile_delays_sub', AlertTriangle],
];

export default function AdminStatTiles({ stats }) {
  const { t } = useLang();
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map(([labelKey, key, helperKey, Icon]) => (
        <div key={key} className="rounded-2xl border border-bordeaux/20 bg-papier p-4 shadow-[3px_3px_0_rgba(26,16,8,0.08)]">
          <div className="mb-4 flex items-start justify-between gap-3">
            <p className="font-ui text-[10px] uppercase tracking-[2px] text-bordeaux/60">{t(labelKey)}</p>
            <Icon size={22} className="shrink-0 text-cta" />
          </div>
          <div className="font-heading text-3xl text-bordeaux">{stats[key] || 0}</div>
          <p className="mt-1 font-body text-sm italic text-bordeaux/55">{t(helperKey)}</p>
        </div>
      ))}
    </div>
  );
}
