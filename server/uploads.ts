// Fichiers autorisés à l'upload : liste blanche + vérification de la signature
// binaire. Le type déclaré par le navigateur n'est jamais cru — sinon un HTML ou
// un SVG piégé serait stocké puis servi depuis l'origine de l'application.

export interface DetectedFile {
  mime: string;
  ext: string;
}

const INLINE_SAFE = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif']);

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = offset; i < offset + length && i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]);
  return out;
}

const SIGNATURES: Array<{ mime: string; ext: string; matches: (bytes: Uint8Array) => boolean }> = [
  { mime: 'image/jpeg', ext: 'jpg', matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', ext: 'png', matches: (b) => b[0] === 0x89 && ascii(b, 1, 3) === 'PNG' },
  { mime: 'image/gif', ext: 'gif', matches: (b) => ascii(b, 0, 4) === 'GIF8' },
  { mime: 'image/webp', ext: 'webp', matches: (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP' },
  { mime: 'image/avif', ext: 'avif', matches: (b) => ascii(b, 4, 4) === 'ftyp' && ['avif', 'avis'].includes(ascii(b, 8, 4)) },
  { mime: 'application/pdf', ext: 'pdf', matches: (b) => ascii(b, 0, 4) === '%PDF' },
];

/** Renvoie le type réel du contenu, ou null s'il n'est pas autorisé. */
export function detectFileType(bytes: Uint8Array): DetectedFile | null {
  // En dessous de 4 octets, aucune signature ne peut correspondre.
  if (!bytes || bytes.length < 4) return null;
  for (const signature of SIGNATURES) {
    if (signature.matches(bytes)) return { mime: signature.mime, ext: signature.ext };
  }
  return null;
}

/** Nom de base sans extension ni caractère douteux (l'extension vient du contenu). */
export function safeBaseName(name: unknown): string {
  const raw = String(name ?? 'fichier').split(/[\\/]/).pop() ?? 'fichier';
  const withoutExt = raw.replace(/\.[^.]*$/, '');
  const clean = withoutExt.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/^_+|_+$/g, '');
  return clean.slice(0, 60) || 'fichier';
}

/** Seules les images s'affichent dans le navigateur ; le reste est téléchargé. */
export function inlineDisposition(mime: string): string {
  return INLINE_SAFE.has(String(mime || '').toLowerCase()) ? 'inline' : 'attachment';
}
