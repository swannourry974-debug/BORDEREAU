import React from 'react';
import { Download, FileImage, FileText } from 'lucide-react';
import BorderoLogo from '@/components/bordero/BorderoLogo';
import { useLang } from '@/lib/LangContext';

export default function DossierExportBar({ onPdf, onPng, loading }) {
  const { t } = useLang();
  return (
    <div className="sticky top-4 z-10 mb-6 rounded-2xl border border-bordeaux/25 bg-creme/95 p-4 shadow-xl backdrop-blur">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <BorderoLogo compact />
          <div>
            <div className="flex items-center gap-2 font-ui text-xs uppercase tracking-[3px] text-bordeaux/60">
              <Download size={15} /> {t('adm_dossier_export')}
            </div>
            <h2 className="font-heading text-3xl text-bordeaux">{t('adm_dossier_download_title')}</h2>
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button onClick={onPdf} disabled={loading} className="min-h-[44px] rounded-2xl bg-cta px-5 py-3 font-ui text-xs font-bold uppercase tracking-[2px] text-cta-foreground shadow-lg disabled:opacity-60">
            <span className="inline-flex items-center gap-2"><FileText size={16} /> {t('adm_dossier_download_pdf')}</span>
          </button>
          <button onClick={onPng} disabled={loading} className="min-h-[44px] rounded-2xl border border-bordeaux/35 bg-creme px-5 py-3 font-ui text-xs font-bold uppercase tracking-[2px] text-bordeaux shadow-lg disabled:opacity-60">
            <span className="inline-flex items-center gap-2"><FileImage size={16} /> {t('adm_dossier_download_png')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}