import React from 'react';
import { useLang } from '@/lib/LangContext';
import {
  Home, Bookmark, Heart, Star, Plane, MapPin, Wallet,
  Package, Camera, BarChart3, Scale, User, Settings, Store,
} from 'lucide-react';

// Icônes de la barre du bas, par vue de l'arborescence (src/config/arborescence.js).
const ICONS = {
  catalogue: Home,
  'accueil-relais': Store,
  etagere: Bookmark,
  wishlist: Heart,
  favoris: Star,
  scanner: Camera,
  'accueil-voyageur': Plane,
  missions: MapPin,
  wallet: Wallet,
  stock: Package,
  profils: BarChart3,
  'progression-collecte': Scale,
  profil: User,
  aide: User,
  admin: Settings,
};

export default function BottomNav({ activePanel, items = [], onSwitch }) {
  const { t } = useLang();
  return (
    <nav
      aria-label={t('nav_aria')}
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        width: '100%',
        background: 'var(--bordero-surface-strong)',
        borderTop: '1px solid var(--bordero-line)',
        display: 'flex',
        zIndex: 100,
        overflowX: 'auto',
        padding: '8px 8px',
        paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {items.map((item) => {
        const active = activePanel === item.view;
        const Icon = ICONS[item.view] || Home;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSwitch(item.view)}
            aria-current={active ? 'page' : undefined}
            className="relative flex flex-1 min-w-[64px] flex-col items-center gap-1 rounded-xl px-1 py-2"
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              outline: 'none',
              color: active ? 'var(--bordeaux)' : 'var(--encre-douce)',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            {active && (
              <span
                aria-hidden="true"
                style={{ position: 'absolute', top: 0, left: '28%', right: '28%', height: 2, borderRadius: 2, background: 'var(--bordeaux)' }}
              />
            )}
            <Icon size={20} strokeWidth={active ? 2.2 : 1.7} aria-hidden="true" />
            <span
              style={{
                fontFamily: "'Inter', sans-serif",
                fontSize: 9,
                letterSpacing: 0.8,
                textTransform: 'uppercase',
                fontWeight: active ? 700 : 500,
                whiteSpace: 'nowrap',
              }}
            >
              {t(item.mobileLabelKey || 'nav_catalogue')}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
