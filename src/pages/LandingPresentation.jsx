import React from 'react';
import { Link } from 'react-router-dom';
import PresentationHero from '@/components/landing/PresentationHero';
import PresentationCards from '@/components/landing/PresentationCards';
import { useLang } from '@/lib/LangContext';

const routeSteps = [
  ['01', 'pub_pres_step1_title', 'pub_pres_step1_text'],
  ['02', 'pub_pres_step2_title', 'pub_pres_step2_text'],
  ['03', 'pub_pres_step3_title', 'pub_pres_step3_text'],
];

export default function LandingPresentation() {
  const { t } = useLang();
  return (
    <main className="min-h-screen bg-creme text-encre">
      <PresentationHero />
      <PresentationCards />

      {/* Timeline itinerary */}
      <section className="bg-creme px-6 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-4xl">
          <p className="font-ui text-xs font-bold uppercase tracking-[0.32em] text-bordeaux/60">
            {t('pub_pres_eyebrow')}
          </p>
          <h2 className="mt-3 font-heading text-4xl font-bold text-bordeaux sm:text-5xl">
            {t('pub_pres_title')}
          </h2>
          <p className="mt-3 max-w-xl font-ui text-lg text-encre/70">
            {t('pub_pres_desc')}
          </p>

          <div className="relative mt-12 pl-8">
            {/* Vertical line */}
            <div className="absolute left-[11px] top-2 bottom-2 w-px bg-bordeaux/20" />

            <div className="space-y-12">
              {routeSteps.map(([step, titleKey, textKey]) => (
                <div key={step} className="relative">
                  {/* Dot */}
                  <div className="absolute -left-8 top-1 flex h-6 w-6 items-center justify-center">
                    <div className="h-3 w-3 rounded-full bg-bordeaux" />
                  </div>
                  <div>
                    <span className="font-ui text-xs font-bold uppercase tracking-[0.24em] text-bordeaux/50">
                      {t('pub_pres_step', { step })}
                    </span>
                    <h3 className="mt-1 font-heading text-2xl font-bold text-bordeaux">{t(titleKey)}</h3>
                    <p className="mt-2 max-w-lg font-ui text-base leading-relaxed text-encre/70">{t(textKey)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Single CTA */}
      <section className="border-t border-bordeaux/15 bg-creme px-6 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="font-heading text-4xl font-bold text-bordeaux sm:text-5xl">
            {t('pub_pres_cta_title')}
          </h2>
          <p className="mx-auto mt-4 max-w-xl font-ui text-lg text-encre/70">
            {t('pub_pres_cta_desc')}
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/landing-lecteur"
              className="inline-block min-h-[48px] bg-bordeaux px-10 py-3 font-ui text-sm font-bold uppercase tracking-[0.16em] text-creme transition-all duration-300 hover:bg-bordeaux-dark"
            >
              {t('pub_pres_start')}
            </Link>
            <Link
              to="/beta"
              className="inline-block min-h-[48px] border border-bordeaux/40 px-10 py-3 font-ui text-sm font-bold uppercase tracking-[0.16em] text-bordeaux transition-all duration-300 hover:bg-bordeaux/10"
            >
              {t('pub_pres_beta')}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
