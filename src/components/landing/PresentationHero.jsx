import React from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

export default function PresentationHero() {
  const { t } = useLang();
  const login = () => base44.auth.redirectToLogin('/catalogue');

  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden py-16 sm:py-20">
      {/* Photo plein écran ; `fetchpriority` reste en minuscules : React 18 ne reconnaît
          pas la forme camelCase `fetchPriority` (arrivée avec React 19). */}
      <img
        src="/assets/photos/img/hero-voyageur-livre.webp"
        alt={t('pub_hero_alt')}
        className="absolute inset-0 h-full w-full object-cover object-[64%_center] sm:object-center"
        {...{ fetchpriority: 'high' }}
      />
      {/* Bordeaux gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-bordeaux/40 via-bordeaux/35 to-bordeaux/70" />

      <div className="relative z-10 mx-auto max-w-4xl px-5 text-center sm:px-6">
        <p className="font-ui text-xs font-bold uppercase tracking-[0.32em] text-creme/70">
          {t('pub_hero_eyebrow')}
        </p>
        <h1 className="mt-5 font-heading text-[2.5rem] font-bold leading-[1.08] text-creme sm:mt-6 sm:text-7xl lg:text-8xl">
          {t('pub_hero_title')}
        </h1>
        <p className="mx-auto mt-5 max-w-2xl font-ui text-base leading-relaxed text-creme/80 sm:mt-6 sm:text-xl">
          {t('pub_hero_desc')}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:mt-10 sm:flex-row">
          <button
            onClick={login}
            className="min-h-[48px] border border-creme/40 bg-creme px-8 py-3 font-ui text-sm font-bold uppercase tracking-[0.16em] text-bordeaux transition-all duration-300 hover:bg-creme/90"
          >
            {t('pub_hero_signin')}
          </button>
          <Link
            to="/landing-lecteur"
            className="min-h-[48px] border border-creme/40 px-8 py-3 font-ui text-sm font-bold uppercase tracking-[0.16em] text-creme transition-all duration-300 hover:bg-creme/10"
          >
            {t('pub_hero_choose')}
          </Link>
        </div>
      </div>
    </section>
  );
}
