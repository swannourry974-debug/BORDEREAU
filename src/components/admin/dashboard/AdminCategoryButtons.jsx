import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

// Accueil admin : toutes les fonctions rangées par groupe, avec une phrase simple.
export default function AdminCategoryButtons({ groups = [], onTabChange }) {
  const { t } = useLang();
  // L'accueil lui-même n'apparaît pas dans la liste des fonctions.
  const visibleGroups = groups
    .map(group => ({ ...group, tabs: group.tabs.filter(tab => tab.id !== 'dashboard') }))
    .filter(group => group.tabs.length > 0);

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-bordeaux/20 bg-papier p-4 shadow-[4px_4px_0_rgba(26,16,8,0.10)]">
        <div className="font-ui text-[10px] font-bold uppercase tracking-[3px] text-bordeaux">{t('adm_hub_title')}</div>
        <div className="font-body text-sm italic text-encre/60">{t('adm_hub_desc')}</div>
      </div>
      {visibleGroups.map(group => (
        <div key={group.id} className="rounded-2xl border border-bordeaux/15 bg-papier/80 p-4 shadow-[3px_3px_0_rgba(26,16,8,0.06)]">
          <div className="font-heading text-xl leading-tight text-bordeaux">{t(group.labelKey)}</div>
          <div className="mb-3 font-body text-sm italic text-encre/60">{t(group.descKey)}</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {group.tabs.map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className="group min-h-[64px] rounded-xl border border-bordeaux/15 bg-creme p-3 text-left transition hover:border-cta hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-cta"
                >
                  <span className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-bordeaux/10 text-bordeaux">
                      {Icon && <Icon size={17} aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-ui text-[12px] font-bold uppercase tracking-[1.2px] text-bordeaux">{t(tab.labelKey)}</span>
                        <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-bordeaux/35 transition group-hover:text-cta" />
                      </span>
                      <span className="mt-0.5 block font-body text-[13px] leading-snug text-encre/65">{t(tab.descKey)}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
