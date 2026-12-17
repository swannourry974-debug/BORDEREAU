import React, { useEffect, useMemo, useState } from 'react';
import { useLang } from '@/lib/LangContext';

const COUNTRY_DATA = {
  France: { emoji: '🇫🇷', zone_id: 'europe', cities: ['Paris', 'Lyon', 'Marseille', 'Toulouse', 'Bordeaux', 'Lille', 'Nantes', 'Albi'] },
  Belgique: { emoji: '🇧🇪', zone_id: 'europe', cities: ['Bruxelles', 'Liège', 'Namur', 'Anvers', 'Charleroi'] },
  Suisse: { emoji: '🇨🇭', zone_id: 'europe', cities: ['Genève', 'Lausanne', 'Zurich', 'Berne', 'Bâle'] },
  Canada: { emoji: '🇨🇦', zone_id: 'international', cities: ['Montréal', 'Québec', 'Toronto', 'Ottawa', 'Vancouver'] },
  'États-Unis': { emoji: '🇺🇸', zone_id: 'international', cities: ['Miami', 'New York', 'Boston', 'Los Angeles', 'Chicago'] },
  Sénégal: { emoji: '🇸🇳', zone_id: 'grand_export', cities: ['Dakar', 'Saint-Louis', 'Thiès', 'Touba', 'Ziguinchor'] },
  'Côte d’Ivoire': { emoji: '🇨🇮', zone_id: 'grand_export', cities: ['Abidjan', 'Yamoussoukro', 'Bouaké', 'San Pedro', 'Daloa'] },
};

const normalize = (value) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

export default function CountryCityAvailability({ onLocationChange }) {
  const { t } = useLang();
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const countryNames = Object.keys(COUNTRY_DATA);
  const matchedCountry = countryNames.find(name => normalize(name) === normalize(country));
  const countryInfo = COUNTRY_DATA[matchedCountry] || { emoji: '🌍', zone_id: 'international', cities: [] };

  const isAvailable = useMemo(() => {
    if (!country.trim() || !city.trim()) return null;
    const score = normalize(`${country}-${city}`).split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
    return score % 2 === 0;
  }, [country, city]);

  useEffect(() => {
    if (country.trim() && city.trim()) {
      onLocationChange?.({ label: `${city.trim()}, ${country.trim()}`, emoji: countryInfo.emoji, zone_id: countryInfo.zone_id });
    }
  }, [country, city, countryInfo.emoji, countryInfo.zone_id, onLocationChange]);

  return (
    <div className="mb-4 rounded-[10px] border border-border bg-papier/90 p-4 shadow-[2px_2px_0_rgba(26,16,8,0.12)]">
      <label className="block text-[10px] uppercase tracking-[2px] text-foreground/55 mb-2">{t('cat_choose_my_country')}</label>
      <input className="w-full rounded-[10px] border border-border bg-creme px-3 py-2 text-sm outline-none focus:border-bordeaux" list="country-options" value={country} onChange={(e) => { setCountry(e.target.value); setCity(''); }} placeholder={t('cat_country_placeholder')} />
      <datalist id="country-options">{countryNames.map(name => <option key={name} value={name} />)}</datalist>

      <label className="block text-[10px] uppercase tracking-[2px] text-foreground/55 mt-3 mb-2">{t('cat_my_city')}</label>
      <input className="w-full rounded-[10px] border border-border bg-creme px-3 py-2 text-sm outline-none focus:border-bordeaux" list="city-options" value={city} onChange={(e) => setCity(e.target.value)} placeholder={t('cat_city_placeholder')} />
      <datalist id="city-options">{countryInfo.cities.map(name => <option key={name} value={name} />)}</datalist>

      {isAvailable !== null && (
        <div className={`mt-3 text-sm font-semibold ${isAvailable ? 'text-green-700' : 'text-red-700'}`}>
          {isAvailable ? t('cat_available_home') : t('cat_unavailable_home')}
        </div>
      )}
    </div>
  );
}
