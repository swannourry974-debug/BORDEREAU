import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

export default function PageNotFound() {
  const { t } = useLang();
  return (
    <main className="bordero-error-page">
      <div className="bordero-error-sheet">
        <div className="bordero-error-tear" aria-hidden="true" />

        <p className="bordero-heading-section">{t('pub_404_eyebrow')}</p>

        <div className="bordero-error-stamp" aria-hidden="true">
          <span className="bordero-error-code">404</span>
        </div>

        <h1 className="bordero-error-title">{t('pub_404_title')}</h1>

        <div className="bordero-wait-rule" aria-hidden="true">✦</div>

        <p className="bordero-error-copy">
          {t('pub_404_desc')}
        </p>

        <div className="bordero-error-actions">
          <Link to="/" className="bordero-action-primary px-6 py-3 text-[11px]">
            {t('pub_404_home')}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <p className="bordero-error-foot">{t('pub_404_foot')}</p>
      </div>
    </main>
  );
}
