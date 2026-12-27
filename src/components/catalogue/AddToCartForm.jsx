import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import SectionTitle from '@/components/shared/SectionTitle';
import CouponButton from '@/components/shared/CouponButton';
import { useCart } from '@/lib/CartContext';
import { base44 } from '@/api/base44Client';
import { getComparativeSavings } from '@/lib/comparativeRates';
import { formatEuro, getBookPriceInfo } from '@/lib/bookPricing';
import { getPrixClient, getZoneById } from '@/lib/tarifsConfig';
import { forfaitForType, readLastDestination, saveLastDestination } from '@/lib/deliveryDestination';
import { toast } from 'sonner';
import { useLang } from '@/lib/LangContext';

function buildCountries(relays, t) {
  const countries = new Map();

  relays.forEach((relay) => {
    const countryCode = relay.pays_code || 'XX';
    const countryName = relay.pays_nom || relay.pays_code || t('cat_country');
    const cityName = relay.ville || t('cat_city');

    if (!countries.has(countryCode)) {
      countries.set(countryCode, {
        code: countryCode,
        name: countryName,
        emoji: relay.emoji_drapeau || '📍',
        zone_id: relay.zone_id || 'international',
        cities: new Map(),
      });
    }

    const country = countries.get(countryCode);
    if (!country.cities.has(cityName)) {
      country.cities.set(cityName, {
        label: `${cityName}${countryName ? `, ${countryName}` : ''}`,
        rawCity: cityName,
        emoji: country.emoji,
        zone_id: relay.zone_id || country.zone_id,
        relays: [],
      });
    }

    country.cities.get(cityName).relays.push({ id: relay.id, name: relay.nom, city: cityName });
  });

  return Array.from(countries.values()).map(country => ({
    ...country,
    cities: Array.from(country.cities.values()),
  }));
}

// Feuille « Où livrer ? » : destination, mode et point relais uniquement.
// Le format du livre est déduit automatiquement et n'est jamais demandé.
export default function AddToCartForm({ book, books = null, initialTransit = 'express', onItemAdded, onClose }) {
  const { t, locale } = useLang();
  const { addItem } = useCart();
  const bookList = useMemo(() => (Array.isArray(books) && books.length > 0 ? books : (book ? [book] : [])), [books, book]);
  const primaryBook = bookList[0] || null;
  const isMulti = bookList.length > 1;
  const [countries, setCountries] = useState([]);
  const [loadingRelays, setLoadingRelays] = useState(false);
  const [countryCode, setCountryCode] = useState('');
  const [cityLabel, setCityLabel] = useState('');
  const [relayName, setRelayName] = useState('');
  const [transit, setTransit] = useState(initialTransit);

  useEffect(() => {
    if (!primaryBook) return;
    setTransit(initialTransit);
    setLoadingRelays(true);
    base44.entities.PointRelais
      .filter({ actif: true, validation_admin: 'valide' }, 'nom', 100)
      .then((relays) => {
        const nextCountries = buildCountries(relays || [], t);
        setCountries(nextCountries);
        const last = readLastDestination();
        const lastCountry = last ? nextCountries.find(c => c.code === last.countryCode) : null;
        const lastCity = lastCountry?.cities.find(v => v.label === last.cityLabel);
        const lastRelay = lastCity?.relays.find(r => r.name === last.relayName);
        if (lastCountry && lastCity && lastRelay) {
          setCountryCode(lastCountry.code);
          setCityLabel(lastCity.label);
          setRelayName(lastRelay.name);
          return;
        }
        const firstCountry = nextCountries[0];
        const firstCity = firstCountry?.cities[0];
        const firstRelay = firstCity?.relays[0];
        setCountryCode(firstCountry?.code || '');
        setCityLabel(firstCity?.label || '');
        setRelayName(firstRelay?.name || '');
      })
      .finally(() => setLoadingRelays(false));
  }, [primaryBook?.id, bookList.length, initialTransit]);

  const country = countries.find(c => c.code === countryCode) || countries[0];
  const city = useMemo(() => country?.cities.find(v => v.label === cityLabel) || country?.cities[0], [country, cityLabel]);
  const relay = city?.relays.find(r => r.name === relayName) || city?.relays[0];
  const zone = getZoneById(city?.zone_id || country?.zone_id || 'international');
  const prixLivraison = getPrixClient(zone, transit);
  const prixLivreInfo = getBookPriceInfo(primaryBook, locale);
  const prixLivre = prixLivreInfo.value;
  const prixLivreARembourser = !prixLivreInfo.available;
  const prixLivresTotal = bookList.reduce((sum, entry) => sum + getBookPriceInfo(entry, locale).value, 0);
  const multiHasRefund = bookList.some((entry) => !getBookPriceInfo(entry, locale).available);
  const destinationLabel = city ? `${city.label}${relay?.name ? ` · ${relay.name}` : ''}` : t('cat_destination_to_choose');
  const comparative = getComparativeSavings(destinationLabel, prixLivraison);
  // Chaque livre ajouté au panier porte sa propre livraison.
  const deliveryCount = Math.max(1, bookList.length);
  const prixLivraisonTotal = prixLivraison * deliveryCount;
  const prixVal = (isMulti ? prixLivresTotal : prixLivre) + prixLivraisonTotal;

  const changeCountry = (code) => {
    const nextCountry = countries.find(c => c.code === code) || countries[0];
    const nextCity = nextCountry?.cities[0];
    const nextRelay = nextCity?.relays[0];
    setCountryCode(nextCountry?.code || '');
    setCityLabel(nextCity?.label || '');
    setRelayName(nextRelay?.name || '');
  };

  const changeCity = (label) => {
    const nextCity = country?.cities.find(v => v.label === label) || country?.cities[0];
    const nextRelay = nextCity?.relays[0];
    setCityLabel(nextCity?.label || '');
    setRelayName(nextRelay?.name || '');
  };

  const handleAddToCart = async () => {
    if (!city || !relay || !bookList.length) {
      toast.error(t('cat_toast_choose_destination_relay'));
      return;
    }

    const zoneId = city.zone_id || country?.zone_id || 'international';
    const selectedCity = { ...city, zone_id: zoneId };
    const selectedRelay = { id: relay.id, name: relay.name, city: city.label };
    for (const entry of bookList) {
      const entryInfo = getBookPriceInfo(entry, locale);
      const entryLivre = entryInfo.value;
      await addItem({
        book: entry,
        forfait: forfaitForType(entry.format_livre || entry.type),
        transit,
        adresse: destinationLabel,
        selectedCity,
        selectedRelay,
        prixLivre: entryLivre,
        prixLivraison,
        prixLivreARembourser: !entryInfo.available,
        prixVal: entryLivre + prixLivraison,
        comparative,
      });
    }
    saveLastDestination({
      countryCode: country?.code || '',
      cityLabel: city.label,
      cityName: city.rawCity || city.label,
      emoji: city.emoji || '',
      zoneId,
      relayId: relay.id || '',
      relayName: relay.name,
      transit,
    });
    if (isMulti) {
      toast.success(t('cat_toast_added_multi', { n: bookList.length }), {
        description: t('cat_toast_added_multi_desc'),
      });
    } else {
      toast.success(t('cat_toast_added_to_cart', { title: primaryBook.title }), {
        description: prixLivreARembourser
          ? `${t('cat_toast_delivery_only')} + ${formatEuro(prixLivraison, locale)}`
          : t('cat_toast_book_delivery', { book: formatEuro(prixLivre, locale), delivery: formatEuro(prixLivraison, locale) }),
      });
    }
    onClose();
    onItemAdded?.();
  };

  return (
    <AnimatePresence>
      {primaryBook && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="overflow-hidden"
        >
          <div className="mb-5 relative p-5" style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', borderRadius: 'var(--bordero-radius-md)', boxShadow: 'var(--bordero-shadow-paper)' }}>
            <div className="flex justify-between items-start gap-4 mb-4">
              <div>
                <div className="font-ui text-[10px] font-bold tracking-[2px] uppercase" style={{ color: 'var(--encre-douce)' }}>
                  {isMulti ? t('cat_add_title_multi', { n: bookList.length }) : t('cat_add_title_single')}
                </div>
                {isMulti
                  ? <div className="font-fell italic text-[12px] text-foreground/55 line-clamp-2">{bookList.map((entry) => entry.title).join(' · ')}</div>
                  : (
                    <>
                      <div className="font-playfair text-[18px] font-bold leading-tight" style={{ color: 'var(--bordeaux)' }}>{primaryBook.title}</div>
                      {primaryBook.author && <div className="font-fell italic text-[12px] text-foreground/55">{primaryBook.author}</div>}
                    </>
                  )}
              </div>
              <button type="button" onClick={onClose} aria-label={t('cat_close')} className="text-bordeaux text-[18px] leading-none cursor-pointer bg-transparent border-none p-0 hover:opacity-70">✕</button>
            </div>

            {loadingRelays ? (
              <div className="font-fell italic text-[13px] text-foreground/50 text-center py-8">{t('cat_add_loading_destinations')}</div>
            ) : countries.length === 0 ? (
              <div className="border border-dashed border-encre/20 bg-creme p-4 text-center mb-4">
                <div className="font-typewriter text-[10px] uppercase tracking-[2px] text-bordeaux mb-2">{t('cat_add_no_relay')}</div>
                <div className="font-fell italic text-[12px] text-foreground/55">{t('cat_add_no_relay_desc')}</div>
              </div>
            ) : (
              <>
                <SectionTitle>{t('cat_step_destination')}</SectionTitle>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  {countries.map(c => (
                    <button key={c.code} type="button" onClick={() => changeCountry(c.code)} aria-pressed={countryCode === c.code} className={`p-3 border text-left transition-all ${countryCode === c.code ? 'border-bordeaux text-bordeaux' : 'border-encre/20 bg-creme text-encre'}`} style={countryCode === c.code ? { background: 'rgba(110,30,46,0.06)' } : undefined}>
                      <span className="text-lg mr-2">{c.emoji}</span><span className="font-typewriter text-[11px] uppercase tracking-[1px]">{c.name}</span>
                    </button>
                  ))}
                </div>
                <div className="space-y-2 mb-5">
                  {country?.cities.map(v => (
                    <button key={v.label} type="button" onClick={() => changeCity(v.label)} aria-pressed={cityLabel === v.label} className={`w-full p-3 border text-left font-typewriter text-[11px] uppercase tracking-[1px] transition-all ${cityLabel === v.label ? 'border-bordeaux text-bordeaux' : 'border-encre/20 bg-creme text-encre'}`} style={cityLabel === v.label ? { background: 'rgba(110,30,46,0.06)' } : undefined}>
                      {cityLabel === v.label ? '✓ ' : ''}{v.emoji} {v.label}
                    </button>
                  ))}
                </div>

                <SectionTitle>{t('cat_step_delivery')}</SectionTitle>
                <div className="grid grid-cols-2 gap-3 mb-5">
                  {[
                    { id: 'express', titleKey: 'cat_mode_express_title', descKey: 'cat_mode_express_desc', delayKey: 'cat_mode_express_delay' },
                    { id: 'collecte', titleKey: 'cat_mode_collecte_title', descKey: 'cat_mode_collecte_desc', delayKey: 'cat_mode_collecte_delay' },
                  ].map(mode => {
                    const active = transit === mode.id;
                    const price = getPrixClient(zone, mode.id);
                    return (
                      <button key={mode.id} type="button" onClick={() => setTransit(mode.id)} aria-pressed={active} className={`text-left border-[1.5px] p-4 transition-all ${active ? 'border-bordeaux text-bordeaux' : 'border-encre/20 bg-creme text-encre'}`} style={active ? { background: 'rgba(110,30,46,0.06)', boxShadow: '3px 3px 0 rgba(110,30,46,0.18)' } : undefined}>
                        <div className="font-typewriter text-[12px] tracking-[1.5px] uppercase">{active ? '✓ ' : ''}{t(mode.titleKey)}</div>
                        <div className="font-serif text-[22px] font-bold text-bordeaux my-1">{formatEuro(price, locale)}</div>
                        <div className="font-fell italic text-[12px] text-foreground/55 leading-tight">{t(mode.descKey)} · {t(mode.delayKey)}</div>
                      </button>
                    );
                  })}
                </div>

                <SectionTitle>{t('cat_step_relay')}</SectionTitle>
                <div className="space-y-2 mb-5">
                  {city?.relays.map(r => (
                    <button key={r.id || r.name} type="button" onClick={() => setRelayName(r.name)} aria-pressed={relayName === r.name} className={`w-full p-3 border text-left transition-all ${relayName === r.name ? 'text-[#2d6a2d]' : 'border-encre/20 bg-creme text-encre'}`} style={relayName === r.name ? { border: '1.5px solid #2d6a2d', background: 'rgba(45,106,45,0.06)' } : undefined}>
                      <div className="font-typewriter text-[11px] uppercase tracking-[1px]">{relayName === r.name ? '✓ ' : ''}{r.name}</div>
                      <div className="font-fell italic text-[11px] text-foreground/45 mt-1">{t('cat_relay_secure')}</div>
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="border-t-[1.5px] border-dashed border-foreground/30 pt-[14px] mt-[14px]">
              <div className="space-y-2 font-typewriter text-[11px] tracking-[1.2px]">
                <div className="flex justify-between gap-4"><span>{t('cat_destination')}</span><strong className="text-right">{destinationLabel}</strong></div>
                {(prixLivreARembourser || (isMulti && multiHasRefund)) && (
                  <div className="font-fell italic text-[11px] tracking-normal text-foreground/55">{t('cat_price_google_unavailable')}</div>
                )}
              </div>
              <div className="flex justify-between items-center mt-[14px]">
                <div>
                  <div className="text-[11px] tracking-[1.5px] uppercase font-typewriter">{t('cat_total_all_inclusive')}</div>
                  <div className="text-[9px] text-foreground/45 mt-[2px] italic font-fell">{t('cat_total_all_inclusive_desc')}</div>
                </div>
                <div className="font-serif text-[28px] font-bold text-bordeaux">{formatEuro(prixVal, locale)}</div>
              </div>
            </div>

            <div className="mt-4 flex gap-[10px]">
              <CouponButton onClick={handleAddToCart} disabled={!city || !relay || loadingRelays} className="flex-1 py-3">
                {t('cat_add_to_cart')} · {formatEuro(prixVal, locale)}
              </CouponButton>
              <CouponButton secondary onClick={onClose}>{t('cat_back')}</CouponButton>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
