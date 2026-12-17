import React from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '@/lib/LangContext';

const cards = [
  {
    titleKey: 'pub_cards_readers_title',
    textKey: 'pub_cards_readers_text',
    href: '/landing-lecteur',
    photo: '/assets/photos/img/role-lecteur.webp',
    altKey: 'pub_cards_readers_alt',
  },
  {
    titleKey: 'pub_cards_travelers_title',
    textKey: 'pub_cards_travelers_text',
    href: '/landing-voyageur',
    photo: '/assets/photos/img/role-voyageur.webp',
    altKey: 'pub_cards_travelers_alt',
  },
  {
    titleKey: 'pub_cards_relays_title',
    textKey: 'pub_cards_relays_text',
    href: '/landing-relais',
    photo: '/assets/photos/img/role-relais.webp',
    altKey: 'pub_cards_relays_alt',
  },
];

export default function PresentationCards() {
  const { t } = useLang();
  return (
    <section className="bg-creme px-6 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-4xl">
        <p className="font-ui text-xs font-bold uppercase tracking-[0.32em] text-bordeaux/60">
          {t('pub_cards_eyebrow')}
        </p>
        <h2 className="mt-3 font-heading text-4xl font-bold text-bordeaux sm:text-5xl">
          {t('pub_cards_title')}
        </h2>
        <p className="mt-3 max-w-xl font-ui text-lg text-encre/70">
          {t('pub_cards_desc')}
        </p>

        <div className="mt-12 space-y-6">
          {cards.map(card => (
            <Link
              key={card.titleKey}
              to={card.href}
              className="group flex items-center gap-6 border border-bordeaux/15 bg-white p-4 transition-all duration-300 hover:border-bordeaux/40 hover:shadow-lg sm:p-6"
            >
              <div className="h-[120px] w-[120px] flex-shrink-0 overflow-hidden">
                <img
                  src={card.photo}
                  alt={t(card.altKey)}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  loading="lazy"
                />
              </div>
              <div className="flex-1">
                <h3 className="font-heading text-2xl font-bold text-bordeaux">{t(card.titleKey)}</h3>
                <p className="mt-2 font-ui text-base leading-relaxed text-encre/70">{t(card.textKey)}</p>
              </div>
              <span className="hidden font-ui text-sm font-bold uppercase tracking-[0.16em] text-bordeaux/60 transition-colors group-hover:text-bordeaux sm:block">
                {t('pub_cards_explore')}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
