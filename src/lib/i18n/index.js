import fr from './fr';
import en from './en';
import es from './es';

// Traductions par domaine (écrans hors espace voyageur).
import publicFr from './parts/public.fr.js';
import publicEn from './parts/public.en.js';
import publicEs from './parts/public.es.js';
import catalogueFr from './parts/catalogue.fr.js';
import catalogueEn from './parts/catalogue.en.js';
import catalogueEs from './parts/catalogue.es.js';
import relaisFr from './parts/relais.fr.js';
import relaisEn from './parts/relais.en.js';
import relaisEs from './parts/relais.es.js';
import adminFr from './parts/admin.fr.js';
import adminEn from './parts/admin.en.js';
import adminEs from './parts/admin.es.js';
import lecteurFr from './parts/lecteur.fr.js';
import lecteurEn from './parts/lecteur.en.js';
import lecteurEs from './parts/lecteur.es.js';
import sharedFr from './parts/shared.fr.js';
import sharedEn from './parts/shared.en.js';
import sharedEs from './parts/shared.es.js';

const merge = (...parts) => Object.assign({}, ...parts);

export const translations = {
  fr: merge(fr, publicFr, catalogueFr, relaisFr, adminFr, lecteurFr, sharedFr),
  en: merge(en, publicEn, catalogueEn, relaisEn, adminEn, lecteurEn, sharedEn),
  es: merge(es, publicEs, catalogueEs, relaisEs, adminEs, lecteurEs, sharedEs),
};

export const SUPPORTED_LANGUAGES = [
  { code: 'fr', label: '🇫🇷 Français' },
  { code: 'en', label: '🇬🇧 English' },
  { code: 'es', label: '🇪🇸 Español' },
];

/** Detect best language from browser, fallback to 'fr' */
export function detectBrowserLanguage() {
  const langs = navigator.languages || [navigator.language || 'fr'];
  for (const l of langs) {
    const code = l.slice(0, 2).toLowerCase();
    if (translations[code]) return code;
  }
  return 'fr';
}
