import React, { useState } from 'react';
import { useLang } from '@/lib/LangContext';

const CONTENU = {
  lecteur: {
    titreKey: 'lec_aide_lecteurs',
    emoji: '📖',
    introKey: 'lec_aide_lecteurs_intro',
    guide: [
      { step: '01', titreKey: 'lec_aide_l1_t', descKey: 'lec_aide_l1_d' },
      { step: '02', titreKey: 'lec_aide_l2_t', descKey: 'lec_aide_l2_d' },
      { step: '03', titreKey: 'lec_aide_l3_t', descKey: 'lec_aide_l3_d' },
    ],
    faq: [
      { qKey: 'lec_aide_lf1_q', rKey: 'lec_aide_lf1_r' },
      { qKey: 'lec_aide_lf2_q', rKey: 'lec_aide_lf2_r' },
      { qKey: 'lec_aide_lf3_q', rKey: 'lec_aide_lf3_r' },
    ],
  },
  voyageur: {
    titreKey: 'lec_aide_voyageurs',
    emoji: '✈️',
    introKey: 'lec_aide_voyageurs_intro',
    guide: [
      { step: '01', titreKey: 'lec_aide_v1_t', descKey: 'lec_aide_v1_d' },
      { step: '02', titreKey: 'lec_aide_v2_t', descKey: 'lec_aide_v2_d' },
      { step: '03', titreKey: 'lec_aide_v3_t', descKey: 'lec_aide_v3_d' },
    ],
    faq: [
      { qKey: 'lec_aide_vf1_q', rKey: 'lec_aide_vf1_r' },
      { qKey: 'lec_aide_vf2_q', rKey: 'lec_aide_vf2_r' },
      { qKey: 'lec_aide_vf3_q', rKey: 'lec_aide_vf3_r' },
    ],
  },
  relais: {
    titreKey: 'lec_aide_relais',
    emoji: '🏪',
    introKey: 'lec_aide_relais_intro',
    guide: [
      { step: '01', titreKey: 'lec_aide_r1_t', descKey: 'lec_aide_r1_d' },
      { step: '02', titreKey: 'lec_aide_r2_t', descKey: 'lec_aide_r2_d' },
      { step: '03', titreKey: 'lec_aide_r3_t', descKey: 'lec_aide_r3_d' },
    ],
    faq: [
      { qKey: 'lec_aide_rf1_q', rKey: 'lec_aide_rf1_r' },
      { qKey: 'lec_aide_rf2_q', rKey: 'lec_aide_rf2_r' },
      { qKey: 'lec_aide_rf3_q', rKey: 'lec_aide_rf3_r' },
    ],
  },
};

function FAQ({ items }) {
  const [open, setOpen] = useState(null);
  return items.map((item, i) => (
    <div key={item.q} className="border-b border-dashed border-bordeaux/15 last:border-b-0">
      <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-4 bg-transparent py-4 text-left">
        <span className="font-ui text-sm font-bold text-encre">{item.q}</span>
        <span className="text-xl text-bordeaux">{open === i ? '−' : '+'}</span>
      </button>
      {open === i && <p className="pb-4 font-body text-lg leading-7 text-encre/70">{item.r}</p>}
    </div>
  ));
}

export default function PanelAide({ role = 'lecteur' }) {
  const { t } = useLang();
  const roleKey = role === 'voyageur' ? 'voyageur' : role === 'relais' ? 'relais' : 'lecteur';
  const [activeRole, setActiveRole] = useState(roleKey);
  const content = CONTENU[activeRole];

  return (
    <div className="space-y-5">
      <header className="bordero-card-premium overflow-hidden p-6">
        <p className="bordero-heading-section">{t('lec_aide_centre')}</p>
        <h1 className="mt-3 font-heading text-4xl text-bordeaux">{t('lec_aide_titre')}</h1>
        <p className="mt-3 font-body text-xl leading-8 text-encre/70">{t('lec_aide_intro')}</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries(CONTENU).map(([key, item]) => (
          <button key={key} onClick={() => setActiveRole(key)} className={`bordero-surface p-4 text-left transition-all ${activeRole === key ? 'ring-2 ring-sepia' : ''}`}>
            <div className="text-3xl">{item.emoji}</div>
            <div className="mt-3 font-ui text-xs font-extrabold uppercase tracking-[0.18em] text-bordeaux">{t(item.titreKey)}</div>
            <p className="mt-2 font-body text-base leading-6 text-encre/65">{t(item.introKey)}</p>
          </button>
        ))}
      </div>

      <section className="bordero-card-premium p-5">
        <div className="mb-5 flex items-center gap-3">
          <span className="text-4xl">{content.emoji}</span>
          <div>
            <p className="font-ui text-[11px] font-extrabold uppercase tracking-[0.22em] text-cta">{t(content.titreKey)}</p>
            <h2 className="font-heading text-3xl text-bordeaux">{t('lec_aide_etapes')}</h2>
          </div>
        </div>
        <div className="grid gap-3">
          {content.guide.map(({ step, titreKey, descKey }) => (
            <div key={step} className="bordero-surface flex gap-4 p-4">
              <div className="font-ui text-xl font-extrabold text-bordeaux/40">{step}</div>
              <div>
                <h3 className="font-ui text-xs font-extrabold uppercase tracking-[0.18em] text-bordeaux">{t(titreKey)}</h3>
                <p className="mt-1 font-body text-lg leading-7 text-encre/70">{t(descKey)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bordero-surface p-5">
        <h2 className="font-heading text-3xl text-bordeaux">{t('lec_aide_faq')}</h2>
        <div className="mt-3">
          <FAQ items={content.faq.map(item => ({ q: t(item.qKey), r: t(item.rKey) }))} />
        </div>
      </section>
    </div>
  );
}
