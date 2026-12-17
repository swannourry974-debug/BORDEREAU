// Inscriptions bêta-testeurs : enregistrement côté serveur et alerte e-mail.
// La liste publique reste anonyme : elle ne renvoie jamais l'adresse e-mail.
import { DB, newId, nowIso } from './db';
import { clientIp, isEmail, normalizeEmail, rateLimit, userFromRequest } from './auth';
import { isAdmin } from './policies';
import { sendMail } from './mail';
import type { Env } from './types';

export const DEFAULT_BETA_NOTIFY_EMAIL = 'contact.swangroupe@gmail.com';

const ROLES = ['lecteur', 'voyageur', 'les_deux'];
const ROLE_LABELS: Record<string, string> = {
  lecteur: 'Lecteur',
  voyageur: 'Voyageur',
  les_deux: 'Lecteur & Voyageur',
};

const DESTINATIONS: Record<string, string[]> = {
  ny: ['new york', 'usa'],
  ct: ['cape town', 'afrique du sud'],
  ck: ['conakry', 'guinée'],
  gp: ['guadeloupe'],
};

interface BetaRow {
  id: string;
  pass_number: string;
  prenom: string;
  email: string;
  role: string;
  ville: string;
  detail: string | null;
  created_date: string;
}

function failure(message: string, status = 400): never {
  const error = new Error(message) as Error & { status: number };
  error.status = status;
  throw error;
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function publicRow(row: BetaRow) {
  return {
    id: row.id,
    passNumber: row.pass_number,
    prenom: row.prenom,
    role: row.role,
    ville: row.ville,
    detail: row.detail ?? '',
    date: row.created_date,
  };
}

async function createSignup(database: DB, env: Env, request: Request): Promise<Response> {
  const ip = clientIp(request, env);
  if (!(await rateLimit(database, `beta:${ip}`, 10, 3600_000))) {
    failure('Trop de tentatives. Réessayez plus tard.', 429);
  }

  const body = await readBody(request);
  const prenom = text(body.prenom, 60);
  const email = normalizeEmail(body.email);
  const ville = text(body.ville, 80);
  const role = text(body.role, 20) || 'lecteur';
  const detail = text(body.detailRole ?? body.detail, 140);

  if (!prenom) failure('Le prénom est requis.');
  if (!isEmail(email)) failure('Adresse e-mail invalide.');
  if (!ville) failure('La ville ou l’escale est requise.');
  if (!ROLES.includes(role)) failure('Rôle invalide.');

  const existing = await database.first<{ id: string }>('SELECT id FROM beta_signups WHERE email = ?', email);
  if (existing) failure('Cette adresse e-mail est déjà enregistrée sur notre liste de bêta-testeurs !', 409);

  const total = Number((await database.first<{ n: number }>('SELECT COUNT(*) AS n FROM beta_signups'))?.n ?? 0);
  const id = newId();
  const created = nowIso();
  const passNumber = `BDR-${new Date().getFullYear()}-${String(total + 1).padStart(3, '0')}`;

  await database.run(
    'INSERT INTO beta_signups (id, pass_number, prenom, email, role, ville, detail, created_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    passNumber,
    prenom,
    email,
    role,
    ville,
    detail || null,
    created,
  );

  const notify = env.BETA_NOTIFY_EMAIL || DEFAULT_BETA_NOTIFY_EMAIL;
  const origin = (env.APP_ORIGIN || new URL(request.url).origin).replace(/\/$/, '');
  await sendMail(env, database, {
    to: notify,
    from_name: 'Bordero',
    subject: `Nouvelle inscription bêta : ${prenom} (${ROLE_LABELS[role] ?? role})`,
    body: [
      'Nouvelle inscription bêta-testeur sur Bordero.',
      '',
      `Prénom : ${prenom}`,
      `E-mail : ${email}`,
      `Rôle : ${ROLE_LABELS[role] ?? role}`,
      `Ville / escale : ${ville}`,
      `Préférence : ${detail || '—'}`,
      `Date : ${created}`,
      `Pass : ${passNumber}`,
      `Total des inscrits : ${total + 1}`,
      '',
      `Registre : ${origin}/beta`,
    ].join('\n'),
  });

  return new Response(
    JSON.stringify({
      signup: publicRow({ id, pass_number: passNumber, prenom, email, role, ville, detail, created_date: created }),
      total: total + 1,
    }),
    { status: 201, headers: { 'Content-Type': 'application/json; charset=utf-8' } },
  );
}

async function listSignups(database: DB): Promise<Response> {
  const rows = await database.all<BetaRow>(
    'SELECT id, pass_number, prenom, email, role, ville, detail, created_date FROM beta_signups ORDER BY created_date DESC LIMIT 50',
  );
  const total = Number((await database.first<{ n: number }>('SELECT COUNT(*) AS n FROM beta_signups'))?.n ?? 0);
  const lecteurs = Number(
    (await database.first<{ n: number }>("SELECT COUNT(*) AS n FROM beta_signups WHERE role IN ('lecteur', 'les_deux')"))?.n ?? 0,
  );
  const voyageurs = Number(
    (await database.first<{ n: number }>("SELECT COUNT(*) AS n FROM beta_signups WHERE role IN ('voyageur', 'les_deux')"))?.n ?? 0,
  );

  const destinations: Record<string, number> = {};
  for (const [key, needles] of Object.entries(DESTINATIONS)) {
    const clause = needles.map(() => 'LOWER(ville) LIKE ?').join(' OR ');
    const params = needles.map((needle) => `%${needle}%`);
    destinations[key] = Number(
      (await database.first<{ n: number }>(`SELECT COUNT(*) AS n FROM beta_signups WHERE ${clause}`, ...params))?.n ?? 0,
    );
  }

  return new Response(
    JSON.stringify({ total, lecteurs, voyageurs, destinations, signups: rows.map(publicRow) }),
    { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
}

function csvCell(value: unknown): string {
  const textValue = value === null || value === undefined ? '' : String(value);
  return /[";\n\r]/.test(textValue) ? `"${textValue.replace(/"/g, '""')}"` : textValue;
}

const CSV_HEADERS: Record<string, string[]> = {
  fr: ['Pass', 'Prénom', 'E-mail', 'Rôle', 'Ville', 'Préférence', 'Date'],
  en: ['Pass', 'First name', 'Email', 'Role', 'City', 'Preference', 'Date'],
  es: ['Pase', 'Nombre', 'Correo electrónico', 'Rol', 'Ciudad', 'Preferencia', 'Fecha'],
};

async function exportSignups(database: DB, request: Request): Promise<Response> {
  const user = await userFromRequest(database, request);
  if (!user) failure('Connexion requise', 401);
  if (!isAdmin(user)) failure('Réservé à l’administration', 403);
  const lang = new URL(request.url).searchParams.get('lang') || 'fr';
  const headers = CSV_HEADERS[lang] || CSV_HEADERS.fr;

  const rows = await database.all<BetaRow>(
    'SELECT id, pass_number, prenom, email, role, ville, detail, created_date FROM beta_signups ORDER BY created_date DESC',
  );
  const lines = [
    headers.join(';'),
    ...rows.map((row) =>
      [row.pass_number, row.prenom, row.email, row.role, row.ville, row.detail ?? '', row.created_date].map(csvCell).join(';'),
    ),
  ];
  const csv = `\uFEFF${lines.join('\n')}\n`;
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="bordero-beta-testeurs.csv"',
    },
  });
}

export async function handleBeta(
  database: DB,
  env: Env,
  request: Request,
  method: string,
  segments: string[],
): Promise<Response | null> {
  if (segments[1] === 'signups' && method === 'POST') return createSignup(database, env, request);
  if (segments[1] === 'signups' && method === 'GET') return listSignups(database);
  if (segments[1] === 'export' && method === 'GET') return exportSignups(database, request);
  return null;
}
