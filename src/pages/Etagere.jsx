import React from 'react';
import WelcomeCard from '@/components/shared/WelcomeCard';
import SectionTitle from '@/components/shared/SectionTitle';
import PerfoStrip from '@/components/shared/PerfoStrip';
import EtagereItem from '@/components/etagere/EtagereItem';
import { useLang } from '@/lib/LangContext';

const EN_COURS = [
  { title: 'Le Petit Prince', detail: 'Poche · 8,90€ · Miami', status: 'enVol', statusKey: 'pub_old_status_en_vol', subDetail: 'CDG → MIA · 28 avr.' },
  { title: "L'Élégance du hérisson", detail: 'Poche · 9,50€ · Miami', status: 'auRelais', statusKey: 'pub_old_status_au_relais', subDetail: 'Café Lumière · Miami' },
  { title: 'Les Misérables', detail: 'Broché · 28,00€ · Miami', status: 'paye', statusKey: 'pub_old_status_paye', subDetail: 'Collecte · 3 mai' },
];

const RECUS = [
  { title: 'Astérix T.1', detail: 'BD · 11,50€ · Miami', status: 'recu', statusKey: 'pub_old_status_recu', subDetail: '14 avr. 2026' },
];

export default function Etagere() {
  const { t } = useLang();
  const withLabels = (items) => items.map(item => ({ ...item, statusLabel: t(item.statusKey) }));
  return (
    <div>
      <WelcomeCard
        eyebrow={t('pub_old_etagere_eyebrow')}
        title={t('pub_old_etagere_title')}
        subtitle={t('pub_old_etagere_subtitle')}
      />

      <SectionTitle>{t('pub_old_etagere_progress')}</SectionTitle>
      {withLabels(EN_COURS).map((item, i) => (
        <EtagereItem key={i} item={item} index={i} />
      ))}

      <PerfoStrip />

      <SectionTitle>{t('pub_old_etagere_received')}</SectionTitle>
      {withLabels(RECUS).map((item, i) => (
        <EtagereItem key={i} item={item} index={i} />
      ))}
    </div>
  );
}
