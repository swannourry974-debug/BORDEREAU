import React from 'react';
import { LogOut } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

export default function AdminSidebar({ tabs = [], groups = [], activeTab, onTabChange, isAgentBordeur, onOfficialLogin }) {
  const { t } = useLang();

  const renderButton = (tab, extraClass = '') => {
    const active = activeTab === tab.id;
    const Icon = tab.icon;
    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => onTabChange(tab.id)}
        className={`min-h-[44px] text-left px-3 py-2.5 rounded-lg font-ui text-[11px] tracking-[1.3px] uppercase transition flex items-center gap-2.5 ${extraClass} ${active ? 'bg-creme text-bordeaux shadow-lg font-bold' : 'text-creme/75 hover:bg-creme/10'}`}
      >
        {Icon && <Icon size={15} aria-hidden="true" className="shrink-0" />}
        <span className={extraClass ? 'whitespace-nowrap' : 'whitespace-normal leading-tight'}>{t(tab.labelKey)}</span>
      </button>
    );
  };

  return (
    <aside className="md:sticky md:top-0 md:h-screen md:w-72 shrink-0 bg-bordeaux text-creme border-r border-or/30 flex flex-col">
      <div className="p-5 border-b border-creme/15">
        <div onDoubleClick={onOfficialLogin} className="font-ui text-[18px] tracking-[5px] uppercase select-none">Bordero</div>
        <div className="font-body italic text-creme/70 text-sm mt-1">{isAgentBordeur ? t('adm_sidebar_agent') : t('adm_sidebar_console')}</div>
      </div>

      {/* Mobile : une seule rangée de boutons qui défile */}
      <nav aria-label={t('adm_sidebar_menu')} className="md:hidden p-3 flex gap-2 overflow-x-auto">
        {tabs.map(tab => renderButton(tab, 'whitespace-nowrap'))}
      </nav>

      {/* Tablette et ordinateur : menu groupé, du plus utile au moins utile */}
      <nav aria-label={t('adm_sidebar_menu')} className="hidden md:flex md:flex-col gap-4 p-3 overflow-y-auto flex-1">
        {groups.map(group => (
          <div key={group.id}>
            <div className="px-2 pb-1.5 font-ui text-[10px] font-bold uppercase tracking-[2.5px] text-creme/50">
              {t(group.labelKey)}
            </div>
            <div className="flex flex-col gap-1">
              {group.tabs.map(tab => renderButton(tab))}
            </div>
          </div>
        ))}
      </nav>

      <a href="/catalogue" className="m-3 mt-auto min-h-[44px] inline-flex items-center justify-center rounded-lg border border-creme/25 text-creme/80 font-ui text-[12px] tracking-[2px] uppercase">{t('adm_back_app')}</a>
      <button
        type="button"
        onClick={onOfficialLogin}
        className="mx-3 mb-3 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-cta px-4 py-3 font-ui text-[12px] font-bold uppercase tracking-[2px] text-cta-foreground shadow-lg shadow-black/15 transition hover:bg-cta-dark"
      >
        <LogOut size={15} />
        {t('adm_logout')}
      </button>
    </aside>
  );
}
