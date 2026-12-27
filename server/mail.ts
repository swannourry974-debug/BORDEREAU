// Envoi d'e-mails : Resend si une clé est fournie, sinon file d'attente en base.
// Rien n'est perdu silencieusement : les messages non envoyés restent visibles dans `outbox`.
import { DB, newId, nowIso } from './db';
import type { Env } from './types';

export interface MailInput {
  to: string;
  subject: string;
  body: string;
  from_name?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Une ligne « [QR_IMAGE] https://…/api/qr?d=… » devient une image dans la version
// HTML de l'e-mail ; la version texte garde seulement le lien cliquable.
const QR_MARKER = /^\[QR_IMAGE\]\s+(?=https?:\/\/[^\s<]+\/api\/qr\?d=[A-Za-z0-9_-]+)/gm;
const QR_HTML = /\[QR_IMAGE\]\s+(https?:\/\/[^\s<]+\/api\/qr\?d=[A-Za-z0-9_-]+)/g;

export function renderMailHtml(body: string): string {
  const paragraphs = escapeHtml(body)
    .replace(QR_HTML, '<img src="$1" alt="QR code" width="200" height="200" style="display:block;border:0;margin:0;" />')
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 14px;">${block.replace(/\n/g, '<br />')}</p>`)
    .join('');
  return `<!doctype html><html lang="fr"><body style="font-family:Georgia,serif;background:#fbf6ee;padding:24px;color:#1a1008;">
  <div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e7dccb;padding:28px;">
    <p style="letter-spacing:3px;font-size:11px;text-transform:uppercase;color:#7a1f2b;margin:0 0 18px;">Bordero</p>
    ${paragraphs}
  </div>
</body></html>`;
}

// Un envoi raté n'est pas perdu : la ligne reste dans `outbox` pour un nouvel essai.
async function deliver(env: Env, input: MailInput): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.MAIL_FROM || 'Bordero <noreply@thebordero.com>',
        to: [String(input.to).trim()],
        subject: input.subject || 'Bordero',
        text: input.body.replace(QR_MARKER, ''),
        html: renderMailHtml(input.body),
      }),
    });
    if (response.ok) return { ok: true };
    const detail = await response.text().catch(() => '');
    return { ok: false, error: `${response.status} ${detail}`.slice(0, 500) };
  } catch (error) {
    return { ok: false, error: String(error).slice(0, 500) };
  }
}

async function queue(db: DB, input: MailInput, status: string, error: string | null, attempts = 0): Promise<void> {
  await db.run(
    'INSERT INTO outbox (id, to_email, from_name, subject, body, status, error, attempts, created_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    newId(),
    String(input.to).trim(),
    input.from_name ?? null,
    input.subject ?? null,
    input.body ?? null,
    status,
    error,
    attempts,
    nowIso(),
  );
}

export async function sendMail(env: Env, db: DB, input: MailInput): Promise<{ queued: boolean }> {
  const to = String(input.to || '').trim();
  if (!to) return { queued: false };

  if (env.RESEND_API_KEY) {
    const result = await deliver(env, input);
    if (result.ok) return { queued: false };
    // L'envoi vient d'échouer : cet essai compte déjà.
    await queue(db, input, 'echec', result.error, 1);
    return { queued: true };
  }

  await queue(db, input, 'en_attente', null);
  return { queued: true };
}

export const OUTBOX_MAX_ATTEMPTS = 3;

// Envoie les messages en attente. Sans clé, rien ne part et rien n'est perdu :
// les lignes restent visibles dans `outbox` avec leur statut.
export async function flushOutbox(
  env: Env,
  db: DB,
  options: { limit?: number } = {},
): Promise<{ sent: number; failed: number; pending: number }> {
  const limit = Math.max(1, Math.min(options.limit ?? 20, 100));
  const waiting = "SELECT COUNT(*) AS n FROM outbox WHERE status IN ('en_attente', 'echec') AND attempts < ?";
  const count = async () => Number((await db.first<{ n: number }>(waiting, OUTBOX_MAX_ATTEMPTS))?.n ?? 0);
  const before = await count();
  if (!env.RESEND_API_KEY) return { sent: 0, failed: 0, pending: before };

  const rows = await db.all<{
    id: string;
    to_email: string;
    from_name: string | null;
    subject: string | null;
    body: string | null;
  }>(
    "SELECT id, to_email, from_name, subject, body FROM outbox WHERE status IN ('en_attente', 'echec') AND attempts < ? ORDER BY created_date LIMIT ?",
    OUTBOX_MAX_ATTEMPTS,
    limit,
  );

  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    const result = await deliver(env, {
      to: row.to_email,
      subject: row.subject ?? '',
      body: row.body ?? '',
      from_name: row.from_name ?? undefined,
    });
    if (result.ok) {
      await db.run(
        "UPDATE outbox SET status = 'envoye', error = NULL, attempts = attempts + 1, sent_date = ? WHERE id = ?",
        nowIso(),
        row.id,
      );
      sent += 1;
    } else {
      await db.run("UPDATE outbox SET status = 'echec', error = ?, attempts = attempts + 1 WHERE id = ?", result.error, row.id);
      failed += 1;
    }
  }

  return { sent, failed, pending: await count() };
}
