export function getFormatLivre(livreType) {
  if (livreType === 'Broché') return 'M';
  if (livreType === 'BD' || livreType === 'Relié') return 'L';
  return 'S';
}

export function assertFormatCoherent(livreType, format) {
  return getFormatLivre(livreType) === format;
}

const MIN_SECRET_LENGTH = 16;

// Secret privé dédié à la signature des jetons Bordero.
// Aucun repli : sans secret correctement configuré, la génération et la
// validation des jetons doivent échouer explicitement.
export function requireQrSecret(secrets) {
  const secret = String(secrets.get('BORDERO_QR_SECRET') || '').trim();
  if (!secret) {
    throw new Error('Configuration de sécurité Bordero incomplète : secret BORDERO_QR_SECRET absent.');
  }
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`Configuration de sécurité Bordero incomplète : le secret BORDERO_QR_SECRET doit contenir au moins ${MIN_SECRET_LENGTH} caractères.`);
  }
  return secret;
}

function toBase64Url(value) {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  return atob(padded);
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature)).map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function hashSecurity(commandeId, lecteurId, formatLivre, secret) {
  const input = `${commandeId}|${lecteurId}|${formatLivre}|${secret}`;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes)).map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function makeToken(payload, secret) {
  const body = toBase64Url(JSON.stringify(payload));
  const signature = await hmacHex(secret, body);
  return `BORDERO-SECURE:${body}.${signature}`;
}

export async function verifyToken(token, secret) {
  if (!token || !token.startsWith('BORDERO-SECURE:')) return null;
  const raw = token.slice('BORDERO-SECURE:'.length);
  const separator = raw.lastIndexOf('.');
  if (separator <= 0) return null;
  const body = raw.slice(0, separator);
  const signature = raw.slice(separator + 1);
  const expected = await hmacHex(secret, body);
  if (signature.length !== expected.length) return null;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i += 1) {
    mismatch |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  if (mismatch !== 0) return null;
  try {
    return JSON.parse(fromBase64Url(body));
  } catch {
    return null;
  }
}