// Plafonds d'upload par compte : nombre de fichiers par heure et volume par 24 h.
// L'état vit en base pour survivre aux redémarrages et ne pas dépendre de la mémoire.

export interface UploadQuotaState {
  count: number;
  countSince: number;
  bytes: number;
  bytesSince: number;
}

export const UPLOAD_LIMITS = {
  maxFileBytes: 15 * 1024 * 1024,
  maxFilesPerHour: 20,
  maxBytesPerDay: 50 * 1024 * 1024,
};

const HOUR = 3_600_000;
const DAY = 86_400_000;

export interface QuotaDecision {
  allowed: boolean;
  state?: UploadQuotaState;
  message?: string;
  status?: number;
}

export function emptyState(now: number): UploadQuotaState {
  return { count: 0, countSince: now, bytes: 0, bytesSince: now };
}

/** Décide d'un envoi sur un état connu ; fonction pure, donc testable. */
export function decideUpload(
  state: UploadQuotaState,
  size: number,
  now: number,
): QuotaDecision & { state: UploadQuotaState } {
  let next = { ...state };
  if (now - next.countSince >= HOUR) next = { ...next, count: 0, countSince: now };
  if (now - next.bytesSince >= DAY) next = { ...next, bytes: 0, bytesSince: now };

  if (!Number.isFinite(size) || size <= 0) {
    return { allowed: false, state: next, message: 'Fichier vide.', status: 400 };
  }
  if (size > UPLOAD_LIMITS.maxFileBytes) {
    return { allowed: false, state: next, message: 'Fichier trop volumineux (15 Mo max).', status: 413 };
  }
  if (next.count >= UPLOAD_LIMITS.maxFilesPerHour) {
    return {
      allowed: false,
      state: next,
      message: "Trop d'envois de fichiers (20 par heure). Réessayez plus tard.",
      status: 429,
    };
  }
  if (next.bytes + size > UPLOAD_LIMITS.maxBytesPerDay) {
    return {
      allowed: false,
      state: next,
      message: "Quota d'envoi atteint (50 Mo par 24 h). Réessayez demain.",
      status: 429,
    };
  }
  return { allowed: true, state: { ...next, count: next.count + 1, bytes: next.bytes + size } };
}

// Réservation atomique : une seule instruction, dont la clause WHERE porte les
// deux plafonds. Deux envois simultanés du même compte sont donc sérialisés par
// SQLite, et celui qui dépasse le plafond ne modifie aucune ligne (changes = 0).
// Paramètres, dans l'ordre : userId, puis (now, size, now) pour l'insertion,
// (now, heure) pour un compteur remis à zéro, etc.
const RESERVE_SQL = `
INSERT INTO upload_quota (user_id, count, count_since, bytes, bytes_since)
VALUES (?, 1, ?, ?, ?)
ON CONFLICT(user_id) DO UPDATE SET
  count       = CASE WHEN ? - count_since >= ? THEN 1 ELSE count + 1 END,
  count_since = CASE WHEN ? - count_since >= ? THEN ? ELSE count_since END,
  bytes       = CASE WHEN ? - bytes_since >= ? THEN ? ELSE bytes + ? END,
  bytes_since = CASE WHEN ? - bytes_since >= ? THEN ? ELSE bytes_since END
WHERE (CASE WHEN ? - count_since >= ? THEN 0 ELSE count END) < ?
  AND (CASE WHEN ? - bytes_since >= ? THEN 0 ELSE bytes END) + ? <= ?`;

interface QuotaDb {
  first<T>(sql: string, ...params: unknown[]): Promise<T | null>;
  run(sql: string, ...params: unknown[]): Promise<number>;
}

interface QuotaRow {
  count: number;
  count_since: number;
  bytes: number;
  bytes_since: number;
}

function stateOf(row: QuotaRow | null, now: number): UploadQuotaState {
  if (!row) return emptyState(now);
  return {
    count: Number(row.count) || 0,
    countSince: Number(row.count_since) || now,
    bytes: Number(row.bytes) || 0,
    bytesSince: Number(row.bytes_since) || now,
  };
}

/** Réserve la place d'un fichier ; l'état n'évolue que si l'envoi est accepté. */
export async function reserveUpload(
  db: QuotaDb,
  userId: string,
  size: number,
  now = Date.now(),
): Promise<QuotaDecision> {
  // Vérifications sans effet de bord (taille, fichier vide) avant la base.
  const basic = decideUpload(emptyState(now), size, now);
  if (!basic.allowed) return basic;

  const changed = await db.run(
    RESERVE_SQL,
    userId,
    now,
    size,
    now,
    now,
    HOUR,
    now,
    HOUR,
    now,
    now,
    DAY,
    size,
    size,
    now,
    DAY,
    now,
    now,
    HOUR,
    UPLOAD_LIMITS.maxFilesPerHour,
    now,
    DAY,
    size,
    UPLOAD_LIMITS.maxBytesPerDay,
  );
  if (changed > 0) return { allowed: true };

  // Refus : on relit l'état pour expliquer lequel des deux plafonds bloque.
  const row = await db.first<QuotaRow>(
    'SELECT count, count_since, bytes, bytes_since FROM upload_quota WHERE user_id = ?',
    userId,
  );
  const retry = decideUpload(stateOf(row, now), size, now);
  return {
    allowed: false,
    state: retry.state,
    message: retry.message ?? "Quota d'envoi atteint.",
    status: retry.status ?? 429,
  };
}
