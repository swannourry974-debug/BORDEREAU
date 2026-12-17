import React from 'react';
import AnalyticsMetricCard from './AnalyticsMetricCard';
import { useLang } from '@/lib/LangContext';

const LABELS = {
  lecteurs: 'adm_role_readers',
  voyageurs: 'adm_role_travelers',
  relais: 'adm_role_relays',
  autres: 'adm_role_other',
};

export default function AnalyticsRolePanel({ roles = {} }) {
  const { t, locale } = useLang();
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Object.entries(LABELS).map(([key, labelKey]) => {
        const data = roles[key] || {};
        return (
          <AnalyticsMetricCard
            key={key}
            label={t(labelKey)}
            value={data.views}
            detail={t('adm_analytics_users_actions', { users: Number(data.users || 0).toLocaleString(locale), events: Number(data.events || 0).toLocaleString(locale) })}
          />
        );
      })}
    </div>
  );
}
