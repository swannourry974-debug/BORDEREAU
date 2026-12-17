import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { useLang } from '@/lib/LangContext';

const missionSteps = [
  ['pub_voy_step1_title', 'pub_voy_step1_text'],
  ['pub_voy_step2_title', 'pub_voy_step2_text'],
  ['pub_voy_step3_title', 'pub_voy_step3_text'],
];

export default function LandingVoyageur() {
  const { t } = useLang();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const handleConnect = () => {
    if (isAuthenticated) {
      navigate('/accueil-voyageur');
      return;
    }
    base44.auth.redirectToLogin(window.location.origin + '/?role=voyageur');
  };

  return (
    <main className="min-h-screen bordero-shell px-5 py-6 text-encre sm:px-8 lg:px-10">
      <section className="mx-auto max-w-6xl">
        <nav className="flex flex-wrap items-center justify-between gap-4 py-4">
          <Link to="/" className="font-ui text-xs font-extrabold uppercase tracking-[0.32em] text-bordeaux">Bordero</Link>
          <div className="flex gap-3 font-ui text-[11px] font-bold uppercase tracking-[0.18em] text-bordeaux/70">
            <Link to="/landing-lecteur">{t('pub_nav_lecteur')}</Link>
            <Link to="/landing-relais">{t('pub_nav_relais')}</Link>
          </div>
        </nav>

        <div className="grid gap-8 py-8 lg:grid-cols-[0.98fr_1.02fr] lg:items-center">
          <div className="rounded-[28px] border border-bordeaux/25 bg-secondary p-6 text-creme shadow-2xl">
            <p className="font-ui text-[11px] font-bold uppercase tracking-[0.28em] text-or">{t('pub_voy_carnet')}</p>
            <div className="mt-6 grid gap-4">
              {[
                ['pub_voy_rank_1', '5,00 €'],
                ['pub_voy_rank_2', '6,50 €'],
                ['pub_voy_rank_3', '8,00 €'],
              ].map(([rankKey, montant]) => (
                <div key={rankKey} className="flex items-center justify-between rounded-2xl border border-creme/15 bg-creme/10 p-5">
                  <span className="font-body text-xl italic text-creme/80">{t(rankKey)}</span>
                  <span className="font-heading text-3xl text-or">{montant}</span>
                </div>
              ))}
            </div>
            <p className="mt-5 text-center font-body text-lg italic text-creme/65">{t('pub_voy_limits')}</p>
          </div>

          <div className="bordero-card-premium p-7 sm:p-10">
            <span className="bordero-badge">{t('pub_voy_badge')}</span>
            <h1 className="bordero-heading-display mt-6 text-5xl sm:text-6xl">{t('pub_voy_title')}</h1>
            <p className="mt-6 font-body text-2xl leading-9 text-encre/75">
              {t('pub_voy_desc')}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button onClick={handleConnect} className="bordero-action-primary px-6 py-3 text-xs">{t('pub_voy_cta_become')}</button>
              <a href="#missions" className="bordero-action-secondary px-6 py-3 text-xs">{t('pub_voy_cta_path')}</a>
            </div>
          </div>
        </div>

        <section id="missions" className="grid gap-4 pb-10 md:grid-cols-3">
          {missionSteps.map(([titleKey, textKey], index) => (
            <article key={titleKey} className="bordero-surface p-6">
              <div className="font-ui text-3xl font-extrabold text-bordeaux/35">0{index + 1}</div>
              <h2 className="mt-4 font-ui text-sm font-extrabold uppercase tracking-[0.2em] text-bordeaux">{t(titleKey)}</h2>
              <p className="mt-3 font-body text-xl leading-8 text-encre/70">{t(textKey)}</p>
            </article>
          ))}
        </section>

        <section className="bordero-card-premium mb-10 p-7 sm:p-8">
          <p className="bordero-heading-section">{t('pub_voy_conditions_title')}</p>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {['pub_voy_cond_1', 'pub_voy_cond_2', 'pub_voy_cond_3'].map((conditionKey) => (
              <div key={conditionKey} className="rounded-2xl border border-bordeaux/15 bg-creme/40 p-5">
                <h3 className="font-heading text-2xl text-bordeaux">{t(conditionKey)}</h3>
                <p className="mt-2 font-body text-lg leading-7 text-encre/70">{t('pub_voy_cond_desc')}</p>
              </div>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
