// Résolution d'un scan dans l'écran relais : QR libre préfixé (référence de
// commande + texte) puis anciens QR texte seul / références classiques.
import { parseQrLibre } from './qr';

type CommandeRelais = Record<string, any>;

export interface ScanRelaisDeps {
  getCommande: (id: string) => Promise<CommandeRelais | null | undefined>;
  listCommandes: () => Promise<CommandeRelais[] | null | undefined>;
  relaisId?: string;
  matchCommande: (commande: CommandeRelais, value: string) => boolean;
}

export type ResultatScanRelais =
  | { commande: CommandeRelais; errorKey?: undefined }
  | { commande?: undefined; errorKey: 'rel_scan_not_found' | 'rel_scan_free_qr_ambiguous' };

export async function resoudreScanRelais(value: string, deps: ScanRelaisDeps): Promise<ResultatScanRelais> {
  const libre = parseQrLibre(value);
  if (libre) {
    const found = await deps.getCommande(libre.commandeId).catch(() => null);
    if (!found || String(found.qr_libre_texte || '').trim() !== libre.texte) {
      return { errorKey: 'rel_scan_not_found' };
    }
    return { commande: found };
  }

  const rows = await deps.listCommandes();
  let found = (rows || []).find((item) => deps.matchCommande(item, value));

  // Ancien QR libre (texte seul) : accepté seulement s'il désigne une seule commande.
  if (!found) {
    const sameText = (rows || []).filter((item) => String(item.qr_libre_texte || '').trim() === value);
    if (sameText.length === 1) {
      found = sameText[0];
    } else if (sameText.length > 1) {
      const relayId = deps.relaisId ? String(deps.relaisId) : '';
      const own = relayId ? sameText.filter((item) => String(item.point_relais_id || '') === relayId) : [];
      if (own.length === 1) found = own[0];
      else return { errorKey: 'rel_scan_free_qr_ambiguous' };
    }
  }

  if (!found) return { errorKey: 'rel_scan_not_found' };
  return { commande: found };
}
