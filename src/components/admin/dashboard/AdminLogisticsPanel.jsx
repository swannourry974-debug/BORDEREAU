import React from 'react';
import { Package, Truck, CheckCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLang } from '@/lib/LangContext';

function StatusCard({ icon: Icon, label, value }) {
  return <div className="bg-creme rounded-xl border border-bordeaux/15 p-4"><Icon className="text-cta mb-3" size={24} /><div className="font-heading text-3xl text-bordeaux">{value}</div><p className="font-ui text-[12px] tracking-[1.4px] uppercase text-bordeaux/65">{label}</p></div>;
}

export default function AdminLogisticsPanel({ stats }) {
  const { t } = useLang();
  const recent = stats.filteredCommandes.slice(0, 6);
  return (
    <Card className="bg-papier border-bordeaux/20">
      <CardHeader><CardTitle className="font-heading text-bordeaux">{t('adm_logistics_title')}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid md:grid-cols-4 gap-4"><StatusCard icon={Package} label={t('adm_status_pending')} value={stats.logistics.attente} /><StatusCard icon={Truck} label={t('adm_state_preparing')} value={stats.logistics.preparation} /><StatusCard icon={CheckCircle} label={t('adm_logistics_delivered')} value={stats.logistics.livrees} /><StatusCard icon={Truck} label={t('adm_logistics_avg_delay')} value={t('adm_logistics_avg_days', { n: stats.avgDelay.toFixed(1) })} /></div>
        {recent.length === 0 ? <div className="text-center text-bordeaux/50 italic py-6">{t('adm_logistics_empty')}</div> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="font-ui text-[11px] uppercase tracking-[1.5px] text-bordeaux/55"><tr><th className="text-left py-2">{t('adm_col_order')}</th><th className="text-left py-2">{t('adm_col_client')}</th><th className="text-left py-2">{t('adm_col_status')}</th><th className="text-right py-2">{t('adm_col_amount')}</th></tr></thead><tbody>{recent.map(c => <tr key={c.id} className="border-t border-bordeaux/10"><td className="py-3 text-bordeaux font-medium">{c.livre_titre || c.id}</td><td className="py-3 text-bordeaux/65">{c.lecteur_email || '—'}</td><td className="py-3 text-bordeaux/65">{c.statut || '—'}</td><td className="py-3 text-right text-bordeaux">{(c.montant_paye || 0).toFixed(2)} €</td></tr>)}</tbody></table></div>}
      </CardContent>
    </Card>
  );
}
