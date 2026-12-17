import React from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

/**
 * Module de recherche de trajets :
 * filtre les missions disponibles par destination (ville d'arrivée ou de départ).
 * La liste des destinations est déduite des missions disponibles.
 */
export default function VoyageurTripSearch({ missions = [], destination = '', onChange, resultCount = null }) {
  const { t } = useLang();
  const destinations = [...new Set(
    missions.flatMap((m) => [m.ville, m.ville_destination, m.depart_ville, m.ville_depart])
      .filter(Boolean)
  )].sort((a, b) => a.localeCompare(b));

  const needle = destination.trim().toLowerCase();
  const active = Boolean(needle);

  return (
    <section
      className="mb-4"
      aria-label={t('voy_trip_title')}
      style={{
        background: 'var(--papier)',
        border: '1.5px solid rgba(26,16,8,0.2)',
        boxShadow: '3px 3px 0 rgba(26,16,8,0.10)',
        padding: '14px 14px 12px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
        <div className="bordero-ui" style={{ fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--bordeaux)' }}>
          {t('voy_trip_title')}
        </div>
        {active && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="bordero-ui"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 4,
              minHeight: 34, padding: '4px 10px', background: 'none',
              border: '1px dashed rgba(26,16,8,0.25)', cursor: 'pointer',
              fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase',
              color: 'var(--encre-douce)',
            }}
          >
            <X size={12} aria-hidden="true" /> {t('voy_trip_clear')}
          </button>
        )}
      </div>

      <label htmlFor="voyageur-trip-destination" style={{ display: 'block', fontFamily: "'Inter', sans-serif", fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--encre-douce)', marginBottom: 5 }}>
        {t('voy_trip_label')}
      </label>
      <div style={{ position: 'relative' }}>
        <Search
          size={18}
          aria-hidden="true"
          style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--bordeaux)' }}
        />
        <input
          id="voyageur-trip-destination"
          type="search"
          list="voyageur-trip-destinations"
          value={destination}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t('voy_trip_placeholder')}
          autoComplete="off"
          className="font-ui"
          style={{
            width: '100%',
            minHeight: 46,
            padding: '10px 12px 10px 38px',
            background: 'var(--creme)',
            border: `1.5px ${active ? 'solid' : 'dashed'} ${active ? 'var(--bordeaux)' : 'rgba(26,16,8,0.25)'}`,
            fontFamily: "'Cormorant Garamond', serif",
            fontSize: 15,
            color: 'var(--encre)',
            outline: 'none',
            boxSizing: 'border-box',
          }}
        />
        <datalist id="voyageur-trip-destinations">
          {destinations.map((city) => <option key={city} value={city} />)}
        </datalist>
      </div>

      {destinations.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          <button
            type="button"
            onClick={() => onChange('')}
            aria-pressed={!active}
            className="bordero-ui"
            style={{
              minHeight: 36, padding: '6px 12px', cursor: 'pointer',
              fontSize: 9, letterSpacing: 1.2, textTransform: 'uppercase',
              background: !active ? '#6E1E2E' : 'var(--bordero-surface)',
              color: !active ? '#F3E8D2' : '#6E1E2E',
              border: `1px solid ${!active ? '#6E1E2E' : 'var(--bordero-line)'}`,
            }}
          >
            {t('voy_trip_all')}
          </button>
          {destinations.map((city) => {
            const selected = city.toLowerCase() === needle;
            return (
              <button
                key={city}
                type="button"
                onClick={() => onChange(selected ? '' : city)}
                aria-pressed={selected}
                className="bordero-ui"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  minHeight: 36, padding: '6px 12px', cursor: 'pointer',
                  fontSize: 9, letterSpacing: 1.2, textTransform: 'uppercase',
                  background: selected ? '#6E1E2E' : 'var(--bordero-surface)',
                  color: selected ? '#F3E8D2' : '#6E1E2E',
                  border: `1px solid ${selected ? '#6E1E2E' : 'var(--bordero-line)'}`,
                }}
              >
                <MapPin size={12} aria-hidden="true" /> {city}
              </button>
            );
          })}
        </div>
      )}

      <div className="bordero-copy" style={{ fontSize: 12, fontStyle: 'italic', marginTop: 10 }}>
        {active
          ? (resultCount === 0
            ? t('voy_trip_empty')
            : resultCount !== null
              ? t(resultCount > 1 ? 'voy_trip_results_plural' : 'voy_trip_results', { n: resultCount, destination: destination.trim() })
              : t('voy_trip_hint'))
          : t('voy_trip_hint')}
      </div>
    </section>
  );
}

/** Vrai si la mission correspond à la destination saisie. */
export function missionMatchesDestination(mission, destination) {
  const needle = (destination || '').trim().toLowerCase();
  if (!needle) return true;
  const fields = [
    mission.ville,
    mission.ville_destination,
    mission.depart_ville,
    mission.ville_depart,
    mission.trajet_label,
  ];
  return fields.some((value) => String(value || '').toLowerCase().includes(needle));
}
