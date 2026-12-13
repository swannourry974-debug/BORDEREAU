export function getFormatLivre(livreType) {
  if (livreType === 'Broché') return 'M';
  if (livreType === 'BD' || livreType === 'Relié') return 'L';
  return 'S';
}

export function assertFormatCoherent(livreType, format) {
  return getFormatLivre(livreType) === format;
}

// Code court lisible au comptoir : série du visuel + 4 caractères dérivés de la commande.
// Déterministe (même commande = même code) et sans caractères ambigus (0/O, 1/I).
export function codeColisBordero(serie, commandeId) {
  const prefix = String(serie || '').trim().toUpperCase();
  if (!prefix) return '';
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let hash = 2166136261;
  for (const char of String(commandeId || '')) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  let rest = Math.abs(hash);
  let suffix = '';
  for (let index = 0; index < 4; index += 1) {
    suffix += alphabet[rest % alphabet.length];
    rest = Math.floor(rest / alphabet.length);
  }
  return `${prefix}-${suffix}`;
}

function toBase64Url(value) {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  return atob(padded);
}

export async function hashSecurity(commandeId, lecteurId, formatLivre, secret) {
  const input = `${commandeId}|${lecteurId}|${formatLivre}|${secret}`;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes)).map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export function makeToken(payload) {
  return `BORDERO-SECURE:${toBase64Url(JSON.stringify(payload))}`;
}

export function parseToken(token) {
  if (!token || !token.startsWith('BORDERO-SECURE:')) return null;
  try {
    return JSON.parse(fromBase64Url(token.replace('BORDERO-SECURE:', '')));
  } catch {
    return null;
  }
}

// Secret serveur à haute entropie : le jeton QR ne peut pas être recalculé côté client.
export function requireQrSecret(secrets) {
  const secret = secrets.get('BORDERO_QR_SECRET');
  if (!secret) throw new Error('BORDERO_QR_SECRET manquant');
  return secret;
}

// Vérifie que le hash porté par le jeton a bien été signé avec le secret serveur.
export async function verifyToken(token, secret) {
  const payload = parseToken(token);
  if (!payload?.ID_Commande) return null;
  const expected = await hashSecurity(payload.ID_Commande, payload.ID_Lecteur || '', payload.Format_Livre || '', secret);
  return expected === payload.Hash_Securite ? payload : null;
}