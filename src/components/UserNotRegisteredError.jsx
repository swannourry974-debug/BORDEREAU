import React from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '@/lib/LangContext';

const UserNotRegisteredError = () => {
  const { t } = useLang();
  return (
    <main className="bordero-error-page">
      <div className="bordero-error-sheet">
        <div className="bordero-error-tear" aria-hidden="true" />

        <p className="bordero-heading-section">{t('pub_unreg_eyebrow')}</p>

        <h1 className="bordero-error-title">{t('pub_unreg_title')}</h1>

        <div className="bordero-wait-rule" aria-hidden="true">✦</div>

        <p className="bordero-error-copy">
          {t('pub_unreg_desc')}
        </p>

        <ol className="bordero-error-list">
          <li>{t('pub_unreg_step_1')}</li>
          <li>{t('pub_unreg_step_2')}</li>
          <li>{t('pub_unreg_step_3')}</li>
        </ol>

        <div className="bordero-error-actions">
          <Link to="/" className="bordero-action-secondary px-6 py-3 text-[11px]">
            {t('pub_unreg_home')}
          </Link>
        </div>
      </div>
    </main>
  );
};

export default UserNotRegisteredError;
