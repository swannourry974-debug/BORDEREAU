import React from 'react';
import { useLang } from '@/lib/LangContext';

const SEGMENTS = 20;

export default function LoadingPassportTicket({ mode = 'loading', progress = 0, onWake }) {
  const { t } = useLang();
  const isIdle = mode === 'idle';
  const filled = Math.round((progress / 100) * SEGMENTS);
  const done = progress >= 100;

  return (
    <>
      <span className="bordero-wait-stamp" aria-hidden="true">
        {isIdle ? t('shr_wait_stamp_idle') : done ? t('shr_wait_stamp_done') : t('shr_wait_stamp_loading')}
      </span>

      <p className="bordero-heading-section">
        {isIdle ? t('shr_wait_title_idle') : t('shr_wait_title_loading')}
      </p>

      <div className="bordero-wait-brand">BORDERO</div>
      <div className="bordero-wait-rule" aria-hidden="true">✦</div>

      {isIdle ? (
        <>
          <p className="bordero-wait-caption">
            {t('shr_wait_caption_idle')}
          </p>
          <button
            type="button"
            className="bordero-action-secondary mt-5 px-6 py-3 text-[11px]"
            onClick={onWake}
          >
            {t('shr_wait_resume')}
          </button>
        </>
      ) : (
        <>
          <div
            className="bordero-wait-perfs"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label={t('shr_wait_progress_aria')}
          >
            {Array.from({ length: SEGMENTS }).map((_, i) => (
              <i key={i} data-on={i < filled ? 'true' : 'false'} />
            ))}
          </div>

          <div className="bordero-wait-meta" aria-hidden="true">
            <span>{t('shr_wait_depart')}</span>
            <span>{progress}%</span>
            <span>{t('shr_wait_visa')}</span>
          </div>

          <p className="bordero-wait-caption" role="status">
            {done ? t('shr_wait_caption_done') : t('shr_wait_caption_loading')}
          </p>
        </>
      )}
    </>
  );
}
