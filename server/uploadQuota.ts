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
  state: UploadQuotaState;
  message?: string;
  status?: number;
}

export function emptyState(now: number): UploadQuotaState {
  return { count: 0, countSince: now, bytes: 0, bytesSince: now };
}

/** Décide d'un envoi et renvoie l'état suivant ; fonction pure, donc testable. */
export function decideUpload(state: UploadQuotaState, size: number, now: number): QuotaDecision {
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

interface QuotaDb {
  first<T>(sql: string, ...params: unknown[]): Promise<T | null>;
  run(sql: string, ...params: unknown[]): Promise<void>;
}

function parseState(raw: unknown): UploadQuotaState | null {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<UploadQuotaState>;
    const numbers = [parsed.count, parsed.countSince, parsed.bytes, parsed.bytesSince];
    if (numbers.some((value) => !Number.isFinite(Number(value)))) return null;
    return {
      count: Number(parsed.count),
      countSince: Number(parsed.countSince),
      bytes: Number(parsed.bytes),
      bytesSince: Number(parsed.bytesSince),
    };
  } catch {
    return null;
  }
}

/** Réserve la place d'un fichier ; l'état n'est écrit que si l'envoi est accepté. */
export async function reserveUpload(
  db: QuotaDb,
  userId: string,
  size: number,
  now = Date.now(),
): Promise<QuotaDecision> {
  const row = await db.first<{ state: string }>('SELECT state FROM upload_usage WHERE user_id = ?', userId);
  const decision = decideUpload(parseState(row?.state) ?? emptyState(now), size, now);
  if (!decision.allowed) return decision;
  await db.run(
    'INSERT INTO upload_usage (user_id, state) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET state = excluded.state',
    userId,
    JSON.stringify(decision.state),
  );
  return decision;
}
