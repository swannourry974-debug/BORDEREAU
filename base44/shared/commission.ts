// Commission voyageur Express : calculée uniquement côté serveur.
// Un voyageur ne peut pas proposer ni modifier sa commission.
const EXPRESS_PART_VOYAGEUR: Record<string, number> = {
  europe: 6,
  international: 10,
  grand_export: 20,
};

export const MAX_MISSIONS_VALISE = 10;

/** Part voyageur de base (en euros) pour une zone. */
export function expressPartForZone(zoneId: unknown): number {
  const key = String(zoneId || '').trim().toLowerCase();
  return EXPRESS_PART_VOYAGEUR[key] ?? EXPRESS_PART_VOYAGEUR.international;
}

/**
 * Commission due au voyageur pour une mission.
 * Source fiable : la part voyageur fixée sur la commande payée.
 * Sinon : le barème de la zone de la mission.
 */
export function commissionForMission(mission: any, commande?: any): number {
  const fromCommande = Number(commande?.part_voyageur);
  const base = Number.isFinite(fromCommande) && fromCommande > 0 ? fromCommande : expressPartForZone(mission?.zone_id);
  return Math.round(base * 100) / 100;
}
