import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import CouponButton from '@/components/shared/CouponButton';
import { toast } from 'sonner';
import { useLang } from '@/lib/LangContext';

export default function AdminCatalogueSync() {
  const { t, locale } = useLang();
  const [lastLog, setLastLog] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadLastLog = async () => {
    const logs = await base44.entities.ImportLog.list('-started_at', 1);
    setLastLog(logs?.[0] || null);
  };

  useEffect(() => {
    loadLastLog().catch(() => {});
  }, []);

  const runTestImport = async () => {
    setLoading(true);
    try {
      const res = await base44.functions.invoke('importAwinCultura', { limit: 1000 });
      toast.success(t('adm_catalogue_test_done'), { description: t('adm_catalogue_test_summary', { books: res.data?.books_created || 0, offers: res.data?.offers_updated || 0 }) });
      await loadLastLog();
    } catch (error) {
      toast.error(t('adm_catalogue_sync_failed'), { description: error?.response?.data?.error || error.message });
      await loadLastLog().catch(() => {});
    } finally {
      setLoading(false);
    }
  };

  const report = lastLog?.control_report || {};

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-bordeaux/20 bg-papier p-4 shadow-[4px_4px_0_rgba(26,16,8,0.08)]">
        <div className="font-ui text-[10px] uppercase tracking-[2px] text-cta">{t('adm_catalogue_centralized')}</div>
        <h2 className="mt-1 font-heading text-2xl text-bordeaux">{t('adm_catalogue_sync_title')}</h2>
        <p className="mt-2 font-body text-sm italic text-bordeaux/60">
          {t('adm_catalogue_sync_desc')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <CouponButton onClick={runTestImport} disabled={loading}>{loading ? t('adm_syncing') : t('adm_catalogue_sync_test_btn')}</CouponButton>
          <CouponButton secondary onClick={loadLastLog}>{t('adm_catalogue_refresh_log')}</CouponButton>
        </div>
      </section>

      <section className="rounded-2xl border border-bordeaux/15 bg-creme p-4">
        <div className="font-ui text-[10px] uppercase tracking-[2px] text-bordeaux/55">{t('adm_catalogue_last_log')}</div>
        {!lastLog ? (
          <div className="mt-3 font-body text-sm italic text-bordeaux/45">{t('adm_catalogue_no_import')}</div>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [t('adm_catalogue_log_status'), lastLog.status],
              [t('adm_catalogue_log_processed'), lastLog.products_processed || 0],
              [t('adm_catalogue_log_books_created'), lastLog.books_created || 0],
              [t('adm_catalogue_log_offers_updated'), lastLog.offers_updated || 0],
              [t('adm_catalogue_log_duplicates'), lastLog.duplicates || 0],
              [t('adm_catalogue_log_errors'), lastLog.errors || 0],
              [t('adm_catalogue_log_start'), lastLog.started_at ? new Date(lastLog.started_at).toLocaleString(locale) : '—'],
              [t('adm_catalogue_log_end'), lastLog.finished_at ? new Date(lastLog.finished_at).toLocaleString(locale) : '—'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-bordeaux/10 bg-papier p-3">
                <div className="font-ui text-[9px] uppercase tracking-[1.4px] text-bordeaux/45">{label}</div>
                <div className="mt-1 font-heading text-lg text-bordeaux">{value}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {report.same_then_category_example && (
        <section className="rounded-2xl border border-cta/25 bg-papier p-4">
          <div className="font-ui text-[10px] uppercase tracking-[2px] text-cta">{t('adm_catalogue_check_title')}</div>
          <div className="mt-2 font-heading text-xl text-bordeaux">{report.same_then_category_example.book.title}</div>
          <div className="font-body text-sm italic text-bordeaux/55">{report.same_then_category_example.book.author || t('adm_author_missing')} · {report.same_then_category_example.book.category || t('adm_category_missing')}</div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {(report.same_then_category_example.suggestions || []).map((item) => (
              <div key={`${item.origin}-${item.id}`} className="rounded-xl border border-bordeaux/10 bg-creme p-3">
                <div className="font-ui text-[9px] uppercase tracking-[1.4px] text-cta">{item.origin === 'same_author' ? t('adm_same_author') : t('adm_same_category')}</div>
                <div className="font-heading text-base text-bordeaux">{item.title}</div>
                <div className="font-body text-xs italic text-bordeaux/50">{item.availability} · {Number(item.price || 0).toFixed(2)} €</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
