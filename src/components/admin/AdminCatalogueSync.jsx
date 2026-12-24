import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import CouponButton from '@/components/shared/CouponButton';
import { formatEuro } from '@/lib/bookPricing';
import { toast } from 'sonner';
import { useLang } from '@/lib/LangContext';

export default function AdminCatalogueSync() {
  const { t, locale } = useLang();
  const [lastLog, setLastLog] = useState(null);
  const [loading, setLoading] = useState(false);
  const [books, setBooks] = useState([]);
  const [booksLoading, setBooksLoading] = useState(false);
  const [bookFilter, setBookFilter] = useState('');
  const [syncLoading, setSyncLoading] = useState(false);
  const [lastSync, setLastSync] = useState(null);

  const loadLastLog = async () => {
    const logs = await base44.entities.ImportLog.list('-started_at', 1);
    setLastLog(logs?.[0] || null);
  };

  const loadBooks = async () => {
    setBooksLoading(true);
    try {
      const rows = await base44.entities.Books.list('-updated_date', 200);
      setBooks(rows || []);
    } catch (error) {
      toast.error(t('adm_isbn_load_failed'), { description: error?.response?.data?.error || error.message });
    } finally {
      setBooksLoading(false);
    }
  };

  useEffect(() => {
    loadLastLog().catch(() => {});
    loadBooks().catch(() => {});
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

  const runPriceSync = async () => {
    setSyncLoading(true);
    try {
      const res = await base44.functions.invoke('synchroniserPrixIsbn', { limit: 50 });
      const summary = res.data || {};
      setLastSync(summary);
      toast.success(t('adm_isbn_sync_done'), {
        description: t('adm_isbn_sync_summary', {
          checked: summary.checked || 0,
          updated: summary.updated || 0,
          unchanged: summary.unchanged || 0,
          notFound: summary.not_found || 0,
          errors: summary.errors || 0,
        }),
      });
      await loadBooks();
    } catch (error) {
      toast.error(t('adm_isbn_sync_failed'), { description: error?.response?.data?.error || error.message });
    } finally {
      setSyncLoading(false);
    }
  };

  const filteredBooks = useMemo(() => {
    const needle = bookFilter.trim().toLowerCase();
    if (!needle) return books;
    return books.filter((book) => `${book.title || ''} ${book.isbn13 || ''}`.toLowerCase().includes(needle));
  }, [books, bookFilter]);

  const statusLabel = (status) => (status ? t(`adm_isbn_status_${status}`) : t('adm_isbn_status_unknown'));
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

      {/* Attributs livre issus de l'API métadonnées ISBN */}
      <section className="rounded-2xl border border-bordeaux/15 bg-papier p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="font-ui text-[10px] uppercase tracking-[2px] text-cta">{t('adm_isbn_eyebrow')}</div>
            <h2 className="mt-1 font-heading text-2xl text-bordeaux">{t('adm_isbn_title')}</h2>
            <p className="mt-2 max-w-2xl font-body text-sm italic text-bordeaux/60">{t('adm_isbn_desc')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <CouponButton onClick={runPriceSync} disabled={syncLoading}>{syncLoading ? t('adm_isbn_syncing') : t('adm_isbn_sync_btn')}</CouponButton>
            <CouponButton secondary onClick={loadBooks} disabled={booksLoading}>{booksLoading ? t('adm_syncing') : t('adm_isbn_refresh')}</CouponButton>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            value={bookFilter}
            onChange={(e) => setBookFilter(e.target.value)}
            placeholder={t('adm_isbn_search_placeholder')}
            className="min-w-[220px] flex-1 rounded-xl border border-bordeaux/20 bg-creme px-3 py-2 font-ui text-sm text-bordeaux outline-none focus:border-bordeaux/50"
          />
          <span className="font-ui text-[10px] uppercase tracking-[1.4px] text-bordeaux/50">
            {t('adm_isbn_loaded_count', { n: filteredBooks.length })}
          </span>
        </div>

        {lastSync && (
          <div className="mt-3 rounded-xl border border-bordeaux/10 bg-creme p-3 font-body text-sm text-bordeaux/70">
            {t('adm_isbn_sync_summary', {
              checked: lastSync.checked || 0,
              updated: lastSync.updated || 0,
              unchanged: lastSync.unchanged || 0,
              notFound: lastSync.not_found || 0,
              errors: lastSync.errors || 0,
            })}
          </div>
        )}

        {booksLoading ? (
          <div className="mt-4 font-body text-sm italic text-bordeaux/45">{t('adm_isbn_loading')}</div>
        ) : filteredBooks.length === 0 ? (
          <div className="mt-4 font-body text-sm italic text-bordeaux/45">{t('adm_isbn_empty')}</div>
        ) : (
          <div className="mt-4 space-y-2">
            {filteredBooks.map((book) => (
              <div key={book.id} className="rounded-xl border border-bordeaux/10 bg-creme p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-heading text-base leading-tight text-bordeaux">{book.title}</div>
                    <div className="font-ui text-[10px] tracking-[0.6px] text-bordeaux/50">{book.isbn13 || '—'}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-heading text-lg leading-tight text-bordeaux">
                      {Number(book.prix_livre) > 0 ? formatEuro(Number(book.prix_livre), locale) : t('adm_isbn_price_missing')}
                    </div>
                    <div className="font-ui text-[9px] uppercase tracking-[1.2px] text-bordeaux/45">{t('adm_isbn_col_price')}</div>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-ui text-[10px] uppercase tracking-[1px] text-bordeaux/60">
                  <span>{t('adm_isbn_col_format')} : <strong className="text-bordeaux">{book.format_livre || t('adm_isbn_to_confirm')}</strong></span>
                  <span>{t('adm_isbn_col_source')} : {[book.format_livre_source, book.prix_livre_source].filter(Boolean).join(' · ') || '—'}</span>
                  <span>{t('adm_isbn_col_status')} : {statusLabel(book.metadata_isbn_statut)}</span>
                  <span>{t('adm_isbn_col_verified')} : {book.metadata_isbn_verifie_le ? new Date(book.metadata_isbn_verifie_le).toLocaleString(locale) : '—'}</span>
                </div>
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
