import React from 'react';
import { useLang } from '@/lib/LangContext';

export default function WaitScreen({ label = undefined }) {
  const { t } = useLang();
  return (
    <div className="bordero-wait" role="status" aria-live="polite">
      <div className="bordero-wait-inline">
        <span className="bordero-loading-indicator" aria-hidden="true" />
        <p className="bordero-wait-caption">{label || t('shr_wait_default')}</p>
      </div>
    </div>
  );
}
