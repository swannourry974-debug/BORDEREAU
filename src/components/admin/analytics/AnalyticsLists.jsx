import React from 'react';
import { useLang } from '@/lib/LangContext';

export default function AnalyticsLists({ topPages = [], topEvents = [] }) {
  const { t } = useLang();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="bordero-card p-4">
        <h3 className="font-ui text-xs uppercase tracking-[2px] text-bordeaux">{t('adm_analytics_key_pages')}</h3>
        <div className="mt-3 divide-y divide-bordeaux/10">
          {topPages.map(page => <div key={page.path} className="py-3 text-sm"><strong>{page.path}</strong><div className="font-body italic text-encre/60">{t('adm_analytics_page_stats', { role: page.role, views: page.views, users: page.users })}</div></div>)}
          {!topPages.length && <p className="font-body italic text-encre/60">{t('adm_analytics_no_pages')}</p>}
        </div>
      </div>
      <div className="bordero-card p-4">
        <h3 className="font-ui text-xs uppercase tracking-[2px] text-bordeaux">{t('adm_analytics_frequent_actions')}</h3>
        <div className="mt-3 divide-y divide-bordeaux/10">
          {topEvents.map(event => <div key={event.name} className="flex justify-between gap-3 py-3 text-sm"><strong>{event.name}</strong><span>{event.count}</span></div>)}
          {!topEvents.length && <p className="font-body italic text-encre/60">{t('adm_analytics_no_events')}</p>}
        </div>
      </div>
    </div>
  );
}
