// Fichiers autorisés à l'upload : liste blanche + vérification de la signature
// binaire. Le type déclaré par le navigateur n'est jamais cru — sinon un HTML ou
// un SVG piégé serait stocké puis servi depuis l'origine de l'application.

export interface DetectedFile {
  mime: string;
  ext: string;
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = offset; i < offset + length && i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]);
  return out;
}

// Signature binaire : seul juge du type réel.
const SIGNATURES: Array<{ mime: string; ext: string; matches: (bytes: Uint8Array) => boolean }> = [
  { mime: 'image/jpeg', ext: 'jpg', matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', ext: 'png', matches: (b) => b[0] === 0x89 && ascii(b, 1, 3) === 'PNG' },
  { mime: 'image/gif', ext: 'gif', matches: (b) => ascii(b, 0, 4) === 'GIF8' },
  { mime: 'image/webp', ext: 'webp', matches: (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP' },
  { mime: 'image/avif', ext: 'avif', matches: (b) => ascii(b, 4, 4) === 'ftyp' && ['avif', 'avis'].includes(ascii(b, 8, 4)) },
  { mime: 'application/pdf', ext: 'pdf', matches: (b) => ascii(b, 0, 4) === '%PDF' },
];

// Fichiers sans signature (confirmation de vol en .eml ou .txt du formulaire
// voyageur) : acceptés seulement sous ces extensions, et toujours servis en
// téléchargement, donc jamais interprétés comme du HTML.
const TEXT_FILES: Record<string, DetectedFile> = {
  txt: { mime: 'text/plain', ext: 'txt' },
  eml: { mime: 'message/rfc822', ext: 'eml' },
};

// Seules les images s'affichent en ligne. Tout le reste (PDF, texte, etc.) est
// téléchargé, donc jamais interprété dans l'origine de l'application.
const INLINE_SAFE = new Set(
  SIGNATURES.filter((signature) => signature.mime.startsWith('image/')).map((signature) => signature.mime),
);

// CSP appliquée aux fichiers servis : aucun script ni ressource, et origine
// isolée (sandbox) même si un contenu actif réussissait à être stocké.
export const FILE_CONTENT_SECURITY_POLICY = "default-src 'none'; sandbox";

function looksLikeText(bytes: Uint8Array): boolean {
  for (let i = 0; i < bytes.length; i += 1) if (bytes[i] === 0) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

function extensionOf(name: unknown): string {
  return String(name ?? '').split('.').pop()?.toLowerCase() ?? '';
}

/** Renvoie le type réel du contenu, ou null s'il n'est pas autorisé. */
export function detectFileType(bytes: Uint8Array, fileName?: unknown): DetectedFile | null {
  // En dessous de 4 octets, aucune signature ne peut correspondre.
  if (!bytes || bytes.length < 4) return null;
  for (const signature of SIGNATURES) {
    if (signature.matches(bytes)) return { mime: signature.mime, ext: signature.ext };
  }
  const text = TEXT_FILES[extensionOf(fileName)];
  return text && looksLikeText(bytes) ? text : null;
}

/** Nom de base sans extension ni caractère douteux (l'extension vient du contenu). */
export function safeBaseName(name: unknown): string {
  const raw = String(name ?? 'fichier').split(/[\\/]/).pop() ?? 'fichier';
  const clean = raw
    .replace(/\.[^.]*$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean.slice(0, 60) || 'fichier';
}

/** Seules les images et les PDF s'affichent dans le navigateur. */
export function inlineDisposition(mime: string): string {
  return INLINE_SAFE.has(String(mime || '').toLowerCase()) ? 'inline' : 'attachment';
}
