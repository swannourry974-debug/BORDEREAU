// Générateur de QR code (mode octet, correction d'erreur M) et encodeur PNG.
// Algorithme adapté de la bibliothèque qrcodegen (c) Project Nayuki — licence MIT.
// Sert à fabriquer les images QR des e-mails via la route publique /api/qr.

export const MAX_QR_TEXT = 300;

// Correction d'erreur M (ordinal 1) : code ECC et nombre de blocs par version (0..40).
const ECC_M = [
  -1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26,
  26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
];
const BLOCKS_M = [
  -1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16,
  17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
];

function appendBits(value: number, length: number, bits: number[]): void {
  for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
}

function getBit(value: number, index: number): boolean {
  return ((value >>> index) & 1) !== 0;
}

function utf8Bytes(text: string): number[] {
  return Array.from(new TextEncoder().encode(text));
}

function getNumRawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

function getNumDataCodewords(version: number): number {
  return Math.floor(getNumRawDataModules(version) / 8) - ECC_M[version] * BLOCKS_M[version];
}

function alignmentPositions(version: number, size: number): number[] {
  if (version === 1) return [];
  const numAlign = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
  return result;
}

function rsMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i -= 1) {
    z = (z << 1) ^ ((z >>> 7) * 285);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xFF;
}

function rsDivisor(degree: number): number[] {
  const result: number[] = new Array(degree - 1).fill(0);
  result.push(1);
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < result.length; j += 1) {
      result[j] = rsMultiply(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = rsMultiply(root, 2);
  }
  return result;
}

function rsRemainder(data: number[], divisor: number[]): number[] {
  const result: number[] = divisor.map(() => 0);
  for (const byte of data) {
    const factor = byte ^ (result.shift() as number);
    result.push(0);
    divisor.forEach((coef, index) => { result[index] ^= rsMultiply(coef, factor); });
  }
  return result;
}

function addEccAndInterleave(version: number, data: number[]): number[] {
  const numBlocks = BLOCKS_M[version];
  const blockEccLen = ECC_M[version];
  const rawCodewords = Math.floor(getNumRawDataModules(version) / 8);
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);
  const divisor = rsDivisor(blockEccLen);
  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < numBlocks; i += 1) {
    const datLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
    const dat = data.slice(k, k + datLen);
    k += dat.length;
    const ecc = rsRemainder(dat, divisor);
    const block = dat.slice();
    if (i < numShortBlocks) block.push(0);
    blocks.push(block.concat(ecc));
  }
  const result: number[] = [];
  for (let i = 0; i < blocks[0].length; i += 1) {
    for (let j = 0; j < numBlocks; j += 1) {
      if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) result.push(blocks[j][i]);
    }
  }
  return result;
}

function maskInvert(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return false;
  }
}

function finderPenaltyAddHistory(runLength: number, history: number[], size: number): void {
  if (history[0] === 0) runLength += size;
  history.pop();
  history.unshift(runLength);
}

function finderPenaltyCountPatterns(history: number[]): number {
  const n = history[1];
  const core = n > 0 && history[2] === n && history[3] === n * 3 && history[4] === n && history[5] === n;
  return (core && history[0] >= n * 4 && history[6] >= n ? 1 : 0) + (core && history[6] >= n * 4 && history[0] >= n ? 1 : 0);
}

function finderPenaltyTerminateAndCount(currentRunColor: boolean, currentRunLength: number, history: number[], size: number): number {
  let runLength = currentRunLength;
  if (currentRunColor) {
    finderPenaltyAddHistory(runLength, history, size);
    runLength = 0;
  }
  runLength += size;
  finderPenaltyAddHistory(runLength, history, size);
  return finderPenaltyCountPatterns(history);
}

function penaltyScore(modules: boolean[][], size: number): number {
  let result = 0;
  for (let y = 0; y < size; y += 1) {
    let runColor = false;
    let runX = 0;
    const history = [0, 0, 0, 0, 0, 0, 0];
    for (let x = 0; x < size; x += 1) {
      if (modules[y][x] === runColor) {
        runX += 1;
        if (runX === 5) result += 3;
        else if (runX > 5) result += 1;
      } else {
        finderPenaltyAddHistory(runX, history, size);
        if (!runColor) result += finderPenaltyCountPatterns(history) * 40;
        runColor = modules[y][x];
        runX = 1;
      }
    }
    result += finderPenaltyTerminateAndCount(runColor, runX, history, size) * 40;
  }
  for (let x = 0; x < size; x += 1) {
    let runColor = false;
    let runY = 0;
    const history = [0, 0, 0, 0, 0, 0, 0];
    for (let y = 0; y < size; y += 1) {
      if (modules[y][x] === runColor) {
        runY += 1;
        if (runY === 5) result += 3;
        else if (runY > 5) result += 1;
      } else {
        finderPenaltyAddHistory(runY, history, size);
        if (!runColor) result += finderPenaltyCountPatterns(history) * 40;
        runColor = modules[y][x];
        runY = 1;
      }
    }
    result += finderPenaltyTerminateAndCount(runColor, runY, history, size) * 40;
  }
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const color = modules[y][x];
      if (color === modules[y][x + 1] && color === modules[y + 1][x] && color === modules[y + 1][x + 1]) result += 3;
    }
  }
  let dark = 0;
  for (const row of modules) {
    for (const cell of row) if (cell) dark += 1;
  }
  const total = size * size;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  result += k * 10;
  return result;
}

function buildQr(version: number, dataCodewords: number[]): boolean[][] {
  const size = version * 4 + 17;
  const modules: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const isFunction: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

  const setFunction = (x: number, y: number, dark: boolean): void => {
    modules[y][x] = dark;
    isFunction[y][x] = true;
  };

  for (let i = 0; i < size; i += 1) {
    setFunction(6, i, i % 2 === 0);
    setFunction(i, 6, i % 2 === 0);
  }

  const drawFinder = (x: number, y: number): void => {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) setFunction(xx, yy, dist !== 2 && dist !== 4);
      }
    }
  };
  drawFinder(3, 3);
  drawFinder(size - 4, 3);
  drawFinder(3, size - 4);

  const drawAlignment = (x: number, y: number): void => {
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        setFunction(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  };
  const alignPos = alignmentPositions(version, size);
  for (let i = 0; i < alignPos.length; i += 1) {
    for (let j = 0; j < alignPos.length; j += 1) {
      if (!((i === 0 && j === 0) || (i === 0 && j === alignPos.length - 1) || (i === alignPos.length - 1 && j === 0))) {
        drawAlignment(alignPos[i], alignPos[j]);
      }
    }
  }

  const drawFormatBits = (mask: number): void => {
    // Niveau M : bits de format = 0.
    const data = (0 << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >>> 9) * 1335);
    const bits = ((data << 10) | rem) ^ 21522;
    for (let i = 0; i <= 5; i += 1) setFunction(8, i, getBit(bits, i));
    setFunction(8, 7, getBit(bits, 6));
    setFunction(8, 8, getBit(bits, 7));
    setFunction(7, 8, getBit(bits, 8));
    for (let i = 9; i < 15; i += 1) setFunction(14 - i, 8, getBit(bits, i));
    for (let i = 0; i < 8; i += 1) setFunction(size - 1 - i, 8, getBit(bits, i));
    for (let i = 8; i < 15; i += 1) setFunction(8, size - 15 + i, getBit(bits, i));
    setFunction(8, size - 8, true);
  };
  drawFormatBits(0);

  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i += 1) rem = (rem << 1) ^ ((rem >>> 11) * 7973);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i += 1) {
      const color = getBit(bits, i);
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunction(a, b, color);
      setFunction(b, a, color);
    }
  }

  const allCodewords = addEccAndInterleave(version, dataCodewords);
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunction[y][x] && bitIndex < allCodewords.length * 8) {
          modules[y][x] = getBit(allCodewords[bitIndex >>> 3], 7 - (bitIndex & 7));
          bitIndex += 1;
        }
      }
    }
  }

  const applyMask = (mask: number): void => {
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (!isFunction[y][x] && maskInvert(mask, x, y)) modules[y][x] = !modules[y][x];
      }
    }
  };

  let bestMask = 0;
  let minPenalty = Infinity;
  for (let mask = 0; mask < 8; mask += 1) {
    applyMask(mask);
    drawFormatBits(mask);
    const penalty = penaltyScore(modules, size);
    if (penalty < minPenalty) {
      bestMask = mask;
      minPenalty = penalty;
    }
    applyMask(mask);
  }
  applyMask(bestMask);
  drawFormatBits(bestMask);
  return modules;
}

/** Matrice QR (true = module sombre) pour un texte en mode octet, correction M. */
export function encodeQr(text: string): { size: number; modules: boolean[][] } {
  const bytes = utf8Bytes(String(text ?? ''));
  let version = 1;
  for (; version <= 40; version += 1) {
    const ccBits = version <= 9 ? 8 : 16;
    const usedBits = 4 + ccBits + bytes.length * 8;
    if (usedBits <= getNumDataCodewords(version) * 8) break;
  }
  if (version > 40) throw new RangeError('Texte trop long pour un QR code');
  if (bytes.length >= 1 << (version <= 9 ? 8 : 16)) throw new RangeError('Texte trop long pour un QR code');

  const bits: number[] = [];
  appendBits(4, 4, bits);
  appendBits(bytes.length, version <= 9 ? 8 : 16, bits);
  for (const byte of bytes) appendBits(byte, 8, bits);
  const capacityBits = getNumDataCodewords(version) * 8;
  appendBits(0, Math.min(4, capacityBits - bits.length), bits);
  appendBits(0, (8 - (bits.length % 8)) % 8, bits);
  for (let pad = 0xEC; bits.length < capacityBits; pad ^= 0xEC ^ 0x11) appendBits(pad, 8, bits);

  const dataCodewords: number[] = new Array(bits.length >> 3).fill(0);
  for (let i = 0; i < bits.length; i += 1) dataCodewords[i >>> 3] |= bits[i] << (7 - (i & 7));
  const modules = buildQr(version, dataCodewords);
  return { size: modules.length, modules };
}

// --- Encodage PNG (niveaux de gris 1 bit, flux zlib non compressé) ---

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array, start: number, end: number): number {
  let crc = 0xFFFFFFFF;
  for (let i = start; i < end; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function zlibStored(data: Uint8Array): Uint8Array {
  const blocks = Math.ceil(data.length / 65535);
  const out = new Uint8Array(2 + data.length + blocks * 5 + 4);
  let pos = 0;
  out[pos++] = 0x78;
  out[pos++] = 0x01;
  let offset = 0;
  while (offset < data.length) {
    const len = Math.min(65535, data.length - offset);
    const final = offset + len >= data.length ? 1 : 0;
    out[pos++] = final;
    out[pos++] = len & 0xFF;
    out[pos++] = (len >>> 8) & 0xFF;
    const nlen = ~len;
    out[pos++] = nlen & 0xFF;
    out[pos++] = (nlen >>> 8) & 0xFF;
    out.set(data.subarray(offset, offset + len), pos);
    pos += len;
    offset += len;
  }
  const adler = adler32(data);
  out[pos++] = (adler >>> 24) & 0xFF;
  out[pos++] = (adler >>> 16) & 0xFF;
  out[pos++] = (adler >>> 8) & 0xFF;
  out[pos++] = adler & 0xFF;
  return out;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}

/** Image PNG d'un QR code (fond blanc, modules noirs, marge de 4 modules). */
export function qrPngBytes(text: string, options: { moduleSize?: number } = {}): Uint8Array {
  const clean = String(text ?? '');
  if (!clean || clean.length > MAX_QR_TEXT) throw new RangeError('Texte QR invalide');
  const { size, modules } = encodeQr(clean);
  const margin = 4;
  const total = size + margin * 2;
  const scale = options.moduleSize && options.moduleSize > 0
    ? Math.max(1, Math.floor(options.moduleSize))
    : Math.max(2, Math.floor(240 / total));
  const dim = total * scale;
  const rowBytes = Math.ceil(dim / 8);
  const raw = new Uint8Array(dim * (1 + rowBytes));
  for (let y = 0; y < dim; y += 1) {
    const rowStart = y * (1 + rowBytes);
    raw[rowStart] = 0;
    const modY = Math.floor(y / scale) - margin;
    for (let x = 0; x < dim; x += 1) {
      const modX = Math.floor(x / scale) - margin;
      const dark = modY >= 0 && modY < size && modX >= 0 && modX < size && modules[modY][modX];
      if (!dark) raw[rowStart + 1 + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, dim);
  ihdrView.setUint32(4, dim);
  ihdr[8] = 1; // 1 bit par pixel
  ihdr[9] = 0; // niveaux de gris
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlibStored(raw)),
    pngChunk('IEND', new Uint8Array(0)),
  ];
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64UrlEncode(text: string): string {
  return bytesToBase64(new TextEncoder().encode(String(text ?? '')))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function decodeQrQuery(value: string): string {
  const raw = String(value ?? '').trim();
  if (!raw || !/^[A-Za-z0-9_-]+$/.test(raw)) return '';
  try {
    const padded = raw.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((raw.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

/** Chemin public de l'image QR d'un texte (route GET /api/qr). */
export function qrImagePath(text: string): string {
  return `/api/qr?d=${base64UrlEncode(text)}`;
}

// QR libre : le texte de l'admin reste visible, la référence de commande le rend unique
// même quand plusieurs commandes partagent le même texte.
export const QR_LIBRE_PREFIX = 'BORDERO-LIBRE:';

export function qrLibreValue(commandeId: string, texte: string): string {
  const id = String(commandeId ?? '').trim();
  const text = String(texte ?? '').trim();
  if (!text) return '';
  if (!id) return text.slice(0, MAX_QR_TEXT);
  const head = `${QR_LIBRE_PREFIX}${id}:`;
  const maxText = Math.max(0, MAX_QR_TEXT - head.length);
  return `${head}${text.slice(0, maxText)}`;
}

export function parseQrLibre(value: string): { commandeId: string; texte: string } | null {
  const raw = String(value ?? '').trim();
  if (!raw.startsWith(QR_LIBRE_PREFIX)) return null;
  const rest = raw.slice(QR_LIBRE_PREFIX.length);
  const sep = rest.indexOf(':');
  if (sep <= 0) return null;
  const commandeId = rest.slice(0, sep).trim();
  const texte = rest.slice(sep + 1).trim();
  if (!commandeId || !texte) return null;
  return { commandeId, texte };
}
