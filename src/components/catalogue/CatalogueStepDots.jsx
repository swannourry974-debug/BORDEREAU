import React from 'react';
import { useLang } from '@/lib/LangContext';

const STEPS = ['cat_step_discovery', 'cat_step_choice', 'cat_step_payment'];

export default function CatalogueStepDots({ step }) {
  const { t } = useLang();
  return (
    <div className="flex items-center justify-center gap-2 mb-4" aria-label={t('cat_step_of', { n: step })}>
      {STEPS.map((labelKey, index) => {
        const i = index + 1;
        return (
          <div key={labelKey} className="flex items-center gap-2">
            <span className={`h-2 rounded-full transition-all ${i === step ? 'w-8 bg-bordeaux' : 'w-2 bg-foreground/20'}`} />
            <span className={`hidden sm:inline font-typewriter text-[9px] uppercase tracking-[1.5px] ${i === step ? 'text-bordeaux' : 'text-foreground/35'}`}>{t(labelKey)}</span>
          </div>
        );
      })}
    </div>
  );
}
