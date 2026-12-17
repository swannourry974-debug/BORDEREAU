// ============================================================
// SYSTÈME DE BADGES BORDERO — VOYAGEURS
// Chaque badge a un id, un emoji, des clés de nom/description,
// un seuil de déclenchement et une "rareté" (commune/rare/légendaire)
// ============================================================

export const BADGES_CONFIG = [
  // — Badges Bordero principaux —
  {
    id: 'petit_courrier',
    emoji: '📬',
    nameKey: 'lec_badge_petit_courrier_nom',
    descriptionKey: 'lec_badge_petit_courrier_desc',
    rarete: 'commune',
    condition: (stats) => stats.livresLivres >= 1,
  },
  {
    id: 'globe_trotteur',
    emoji: '🌍',
    nameKey: 'lec_badge_globe_trotteur_nom',
    descriptionKey: 'lec_badge_globe_trotteur_desc',
    rarete: 'rare',
    condition: (stats) => stats.livresLivres >= 10,
  },
  {
    id: 'ambassadeur',
    emoji: '🎖️',
    nameKey: 'lec_badge_ambassadeur_nom',
    descriptionKey: 'lec_badge_ambassadeur_desc',
    rarete: 'legendaire',
    condition: (stats) => stats.livresLivres >= 30,
  },

  // — Quantité de livres transportés —
  {
    id: 'premier_pas',
    emoji: '📖',
    nameKey: 'lec_badge_premier_pas_nom',
    descriptionKey: 'lec_badge_premier_pas_desc',
    rarete: 'commune',
    condition: (stats) => stats.livresLivres >= 1,
  },
  {
    id: 'grand_lecteur',
    emoji: '📚',
    nameKey: 'lec_badge_grand_lecteur_nom',
    descriptionKey: 'lec_badge_grand_lecteur_desc',
    rarete: 'rare',
    condition: (stats) => stats.livresLivres >= 10,
  },
  {
    id: 'bibliothecaire',
    emoji: '🏛️',
    nameKey: 'lec_badge_bibliothecaire_nom',
    descriptionKey: 'lec_badge_bibliothecaire_desc',
    rarete: 'legendaire',
    condition: (stats) => stats.livresLivres >= 50,
  },
  {
    id: 'passeur_de_pages',
    emoji: '🌍',
    nameKey: 'lec_badge_passeur_de_pages_nom',
    descriptionKey: 'lec_badge_passeur_de_pages_desc',
    rarete: 'legendaire',
    condition: (stats) => stats.livresLivres >= 100,
  },

  // — Rapidité de livraison —
  {
    id: 'voyageur_eclair',
    emoji: '⚡',
    nameKey: 'lec_badge_voyageur_eclair_nom',
    descriptionKey: 'lec_badge_voyageur_eclair_desc',
    rarete: 'rare',
    condition: (stats) => stats.livraisonsRapides >= 3,
  },
  {
    id: 'courrier_express',
    emoji: '🚀',
    nameKey: 'lec_badge_courrier_express_nom',
    descriptionKey: 'lec_badge_courrier_express_desc',
    rarete: 'legendaire',
    condition: (stats) => stats.livraisonsUltraRapides >= 10,
  },

  // — Valise pleine —
  {
    id: 'valise_pleine',
    emoji: '🧳',
    nameKey: 'lec_badge_valise_pleine_nom',
    descriptionKey: 'lec_badge_valise_pleine_desc',
    rarete: 'rare',
    condition: (stats) => stats.maxLivresParVoyage >= 10,
  },

  // — Fidélité —
  {
    id: 'voyageur_fidele',
    emoji: '🎖️',
    nameKey: 'lec_badge_voyageur_fidele_nom',
    descriptionKey: 'lec_badge_voyageur_fidele_desc',
    rarete: 'commune',
    condition: (stats) => stats.missionsAcceptees >= 5,
  },
  {
    id: 'ambassadeur',
    emoji: '✦',
    nameKey: 'lec_badge_ambassadeur_bordero_nom',
    descriptionKey: 'lec_badge_ambassadeur_bordero_desc',
    rarete: 'legendaire',
    condition: (stats) => stats.missionsAcceptees >= 20,
  },

  // — Destinations —
  {
    id: 'globe_trotter',
    emoji: '🗺️',
    nameKey: 'lec_badge_globe_trotter_nom',
    descriptionKey: 'lec_badge_globe_trotter_desc',
    rarete: 'rare',
    condition: (stats) => stats.paysVisites >= 3,
  },
];

export const RARETE_STYLES = {
  commune: {
    border: '1px solid hsl(var(--border))',
    bg: 'var(--papier)',
    labelKey: 'lec_rarete_commune',
    labelColor: 'hsl(var(--muted-foreground))',
    glow: 'none',
  },
  rare: {
    border: '1.5px solid var(--sepia)',
    bg: 'rgba(139,105,20,0.06)',
    labelKey: 'lec_rarete_rare',
    labelColor: 'var(--sepia)',
    glow: '0 0 8px rgba(139,105,20,0.2)',
  },
  legendaire: {
    border: '2px solid var(--bordeaux)',
    bg: 'rgba(128,0,32,0.06)',
    labelKey: 'lec_rarete_legendaire',
    labelColor: 'var(--bordeaux)',
    glow: '0 0 12px rgba(128,0,32,0.18)',
  },
};

/**
 * Calcule quels badges sont débloqués pour un ensemble de stats.
 * @param {object} stats - { livresLivres, livraisonsRapides, livraisonsUltraRapides, maxLivresParVoyage, missionsAcceptees, paysVisites }
 * @returns {string[]} liste des badge IDs débloqués
 */
export function getBadgesDebloques(stats) {
  return BADGES_CONFIG.filter(b => b.condition(stats)).map(b => b.id);
}
