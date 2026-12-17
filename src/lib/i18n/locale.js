export const LOCALES = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES' };

export function localeFor(lang) {
  return LOCALES[lang] || 'fr-FR';
}
