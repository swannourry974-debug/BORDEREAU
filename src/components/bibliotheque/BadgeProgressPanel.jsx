import React from 'react';
import { BADGE_LEVELS, getReaderLevel } from './libraryUtils';
import { useLang } from '@/lib/LangContext';

function clampPercent(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export default function BadgeProgressPanel({ count }) {
  const { t } = useLang();
  const level = getReaderLevel(count);
  return (
    <section className="bordero-card mt-5 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="bordero-title text-xl" style={{ color: 'var(--bordeaux)' }}>{t('cat_badges')}</h2>
          <p className="text-xs" style={{ color: 'var(--encre-douce)' }}>{t('cat_badges_sub')}</p>
        </div>
        <div className="bordero-ui text-xs font-bold uppercase tracking-[1px]" style={{ color: 'var(--bordeaux-dark)' }}>
          {t('cat_books_progress', { n: count, next: level.next.threshold })}
        </div>
      </div>

      <div
        className="mb-4 h-2.5 overflow-hidden rounded-full"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={level.progress}
        aria-label={t('cat_reader_level')}
        style={{ background: 'rgba(75, 18, 32, 0.14)', border: '1px solid rgba(75, 18, 32, 0.16)' }}
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${level.progress}%`, background: 'linear-gradient(90deg, var(--bordeaux), var(--sepia))' }}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {BADGE_LEVELS.map((badge) => {
          const unlocked = count >= badge.threshold;
          const percent = clampPercent((count / badge.threshold) * 100);
          const seen = Math.min(count, badge.threshold);
          return (
            <div
              key={badge.name}
              className="flex min-w-0 flex-col gap-2.5 p-3"
              style={{
                background: unlocked ? '#FFFBF2' : '#F7EEDC',
                border: unlocked ? '1px solid rgba(110, 30, 46, 0.34)' : '1px dashed rgba(75, 18, 32, 0.28)',
                borderRadius: 'var(--bordero-radius-md)',
                boxShadow: unlocked ? '0 4px 12px rgba(59, 42, 35, 0.10)' : 'none',
              }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl"
                  style={{
                    background: unlocked
                      ? 'linear-gradient(145deg, #D7BB78, #C7A15A)'
                      : 'rgba(107, 85, 69, 0.10)',
                    color: unlocked ? '#3B2A23' : '#6B5545',
                    border: unlocked ? '1px solid rgba(75, 18, 32, 0.32)' : '1px dashed rgba(107, 85, 69, 0.42)',
                    boxShadow: unlocked ? 'inset 0 1px 0 rgba(255,248,234,0.65), 0 2px 6px rgba(59,42,35,0.16)' : 'none',
                  }}
                >
                  {badge.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="bordero-title truncate text-base leading-tight" style={{ color: unlocked ? 'var(--bordeaux-dark)' : 'var(--encre)' }}>
                    {t(badge.nameKey)}
                  </div>
                  <div className="bordero-ui mt-0.5 text-[10px] font-bold uppercase tracking-[0.8px]" style={{ color: unlocked ? '#6E1E2E' : '#6B5545' }}>
                    {unlocked ? t('cat_badge_unlocked') : t('cat_books_progress', { n: seen, next: badge.threshold })}
                  </div>
                </div>
              </div>
              <div>
                <div
                  className="h-2 overflow-hidden rounded-full"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  aria-label={t(badge.nameKey)}
                  style={{ background: 'rgba(75, 18, 32, 0.12)', border: '1px solid rgba(75, 18, 32, 0.12)' }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${percent}%`,
                      background: unlocked
                        ? 'linear-gradient(90deg, #6E1E2E, #C7A15A)'
                        : 'linear-gradient(90deg, #8B5A2B, #C7A15A)',
                    }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px]" style={{ color: '#6B5545' }}>
                  <span>{t('cat_books_owned', { n: badge.threshold })}</span>
                  <span style={{ color: unlocked ? 'var(--bordeaux-dark)' : 'var(--encre-douce)', fontWeight: 700 }}>{percent}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
