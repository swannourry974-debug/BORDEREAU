import React from 'react';
import { AlertTriangle, Clock, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLang } from '@/lib/LangContext';

function AlertCard({ icon: Icon, title, value, detail, tone }) {
  return <div className="rounded-xl border border-bordeaux/15 bg-creme p-4 flex gap-3"><div className={`h-10 w-10 rounded-lg flex items-center justify-center ${tone}`}><Icon size={20} /></div><div><div className="font-heading text-2xl text-bordeaux">{value}</div><p className="font-ui text-[12px] uppercase tracking-[1.4px] text-bordeaux">{title}</p><p className="text-sm italic text-bordeaux/55 mt-1">{detail}</p></div></div>;
}

export default function AdminAlertsPanel({ stats }) {
  const { t } = useLang();
  return (
    <Card className="bg-papier border-bordeaux/20">
      <CardHeader><CardTitle className="font-heading text-bordeaux">{t('adm_alerts_title')}</CardTitle></CardHeader>
      <CardContent className="grid lg:grid-cols-3 gap-4">
        <AlertCard icon={Clock} title={t('adm_alerts_blocked')} value={stats.bloquees.length} detail={t('adm_alerts_blocked_detail')} tone="bg-orange-100 text-cta" />
        <AlertCard icon={AlertTriangle} title={t('adm_alerts_disputes')} value={stats.litiges.length} detail={t('adm_alerts_disputes_detail')} tone="bg-red-100 text-red-700" />
        <AlertCard icon={ShieldCheck} title={t('adm_alerts_profiles')} value={stats.profilsAttente} detail={t('adm_alerts_profiles_detail')} tone="bg-amber-100 text-amber-700" />
      </CardContent>
    </Card>
  );
}
