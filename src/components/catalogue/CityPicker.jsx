import React, { useState } from 'react';
import { ZONES } from '@/lib/tarifsConfig';
import { useLang } from '@/lib/LangContext';

const VILLES_PAR_ZONE = {
  europe: [
    { label: 'Paris, France', labelKey: 'cat_city_paris_fr', emoji: '🇫🇷' },
    { label: 'Londres, Royaume-Uni', labelKey: 'cat_city_londres_uk', emoji: '🇬🇧' },
    { label: 'Berlin, Allemagne', labelKey: 'cat_city_berlin_de', emoji: '🇩🇪' },
    { label: 'Bruxelles, Belgique', labelKey: 'cat_city_bruxelles_be', emoji: '🇧🇪' },
    { label: 'Genève, Suisse', labelKey: 'cat_city_geneve_ch', emoji: '🇨🇭' },
    { label: 'Madrid, Espagne', labelKey: 'cat_city_madrid_es', emoji: '🇪🇸' },
  ],
  international: [
    { label: 'Miami, FL — USA', labelKey: 'cat_city_miami_us', emoji: '🇺🇸' },
    { label: 'New York, NY — USA', labelKey: 'cat_city_newyork_us', emoji: '🇺🇸' },
    { label: 'Montréal, Canada', labelKey: 'cat_city_montreal_ca', emoji: '🇨🇦' },
    { label: 'Sydney, Australie', labelKey: 'cat_city_sydney_au', emoji: '🇦🇺' },
    { label: 'Dubaï, EAU', labelKey: 'cat_city_dubai_ae', emoji: '🇦🇪' },
    { label: 'Tokyo, Japon', labelKey: 'cat_city_tokyo_jp', emoji: '🇯🇵' },
  ],
  grand_export: [
    { label: 'Abidjan, Côte d\'Ivoire', labelKey: 'cat_city_abidjan_ci', emoji: '🇨🇮' },
    { label: 'Dakar, Sénégal', labelKey: 'cat_city_dakar_sn', emoji: '🇸🇳' },
    { label: 'Douala, Cameroun', labelKey: 'cat_city_douala_cm', emoji: '🇨🇲' },
    { label: 'Lagos, Nigéria', labelKey: 'cat_city_lagos_ng', emoji: '🇳🇬' },
    { label: 'São Paulo, Brésil', labelKey: 'cat_city_saopaulo_br', emoji: '🇧🇷' },
    { label: 'Mexico, Mexique', labelKey: 'cat_city_mexico_mx', emoji: '🇲🇽' },
  ],
};

export default function CityPicker({ selected, onSelect, onClose }) {
  const { t } = useLang();
  const [activeZone, setActiveZone] = useState(null);

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200,
      background: 'rgba(26,16,8,0.85)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end',
    }} onClick={onClose}>
      <div
        style={{
          width: '100%', maxWidth: 480,
          background: 'var(--papier)',
          borderTop: '3px solid var(--bordeaux)',
          padding: '24px 20px 32px',
          maxHeight: '80vh',
          overflowY: 'auto',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 11, letterSpacing: 3, textTransform: 'uppercase', color: 'var(--encre)' }}>
              {t('cat_choose_destination')}
            </div>
            <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 12, color: 'rgba(26,16,8,0.5)', marginTop: 2 }}>
              {t('cat_choose_destination_sub')}
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', opacity: 0.5, color: 'var(--encre)' }}>✕</button>
        </div>

        {/* Zones */}
        {!activeZone && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {Object.values(ZONES).map(zone => (
              <button
                key={zone.id}
                onClick={() => setActiveZone(zone.id)}
                style={{
                  background: 'var(--creme)',
                  border: '1.5px solid rgba(26,16,8,0.15)',
                  padding: '12px 14px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 20 }}>{zone.emoji}</span>
                  <div>
                    <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--encre)' }}>
                      {zone.label}
                    </div>
                    <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, color: 'rgba(26,16,8,0.45)', marginTop: 2 }}>
                      {t('cat_from_price_cities', { price: zone.express.prix_client.toFixed(2), n: VILLES_PAR_ZONE[zone.id]?.length || 0 })}
                    </div>
                  </div>
                </div>
                <span style={{ fontSize: 12, opacity: 0.4, color: 'var(--encre)' }}>›</span>
              </button>
            ))}
          </div>
        )}

        {/* Villes de la zone sélectionnée */}
        {activeZone && (
          <>
            <button
              onClick={() => setActiveZone(null)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 2,
                textTransform: 'uppercase', color: 'var(--bordeaux)', marginBottom: 14,
                display: 'flex', alignItems: 'center', gap: 6,
              }}
            >
              {t('cat_back_zones')}
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(VILLES_PAR_ZONE[activeZone] || []).map(ville => {
                const isSelected = selected?.label === ville.label;
                return (
                  <button
                    key={ville.label}
                    onClick={() => { onSelect({ ...ville, zone_id: activeZone }); onClose(); }}
                    style={{
                      background: isSelected ? 'rgba(128,0,32,0.07)' : 'var(--creme)',
                      border: isSelected ? '2px solid var(--bordeaux)' : '1.5px solid rgba(26,16,8,0.15)',
                      padding: '12px 14px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <span style={{ fontSize: 20 }}>{ville.emoji}</span>
                    <span style={{
                      fontFamily: 'Special Elite, monospace', fontSize: 12,
                      letterSpacing: 1, textTransform: 'uppercase',
                      color: isSelected ? 'var(--bordeaux)' : 'var(--encre)',
                    }}>
                      {t(ville.labelKey)}
                    </span>
                    {isSelected && <span style={{ marginLeft: 'auto', color: 'var(--bordeaux)', fontSize: 14 }}>✓</span>}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}