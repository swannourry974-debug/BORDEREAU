import { getComparativeSavings } from '@/lib/comparativeRates';
import { getBookPriceInfo } from '@/lib/bookPricing';
import { getPrixClient, getZoneById } from '@/lib/tarifsConfig';

const STORAGE_KEY = 'bordero_last_destination_v1';

// Le format n'est jamais demandé au lecteur : il est déduit du livre.
export const forfaitForType = (type) => (
  type === 'BD' || type === 'Relié' || type === 'Beau Livre' ? 'L' : type === 'Broché' ? 'M' : 'S'
);

export function readLastDestination() {
  if (typeof window === 'undefined') return null;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    if (!parsed || !parsed.cityLabel || !parsed.relayName || !parsed.zoneId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLastDestination(destination) {
  if (typeof window === 'undefined' || !destination) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(destination));
  } catch {
    /* stockage indisponible : l'ajout reste valable pour la session */
  }
}

// Reconstruit un article de panier à partir de la dernière destination mémorisée.
export function buildCartItemFromDestination(book, destination, locale = 'fr-FR') {
  if (!book || !destination?.cityLabel || !destination?.relayName) return null;
  const transit = destination.transit === 'collecte' ? 'collecte' : 'express';
  const zone = getZoneById(destination.zoneId);
  const prixLivraison = getPrixClient(zone, transit);
  const priceInfo = getBookPriceInfo(book, locale);
  const prixLivre = priceInfo.value;
  const cityLabel = destination.cityLabel;
  const relayName = destination.relayName;
  const adresse = `${cityLabel} · ${relayName}`;
  const selectedCity = {
    label: cityLabel,
    rawCity: destination.cityName || cityLabel,
    emoji: destination.emoji || '📍',
    zone_id: destination.zoneId,
    relays: [],
  };
  const selectedRelay = { id: destination.relayId || '', name: relayName, city: cityLabel };

  return {
    book,
    forfait: forfaitForType(book.format_livre || book.type),
    transit,
    adresse,
    selectedCity,
    selectedRelay,
    prixLivre,
    prixLivraison,
    prixLivreARembourser: !priceInfo.available,
    prixVal: prixLivre + prixLivraison,
    comparative: getComparativeSavings(adresse, prixLivraison),
  };
}
