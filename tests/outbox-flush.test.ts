// Sans clé Resend, un e-mail reste dans `outbox`. Dès qu'une clé existe, le
// cron envoie la file et retente un échec sans boucler à l'infini.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DB } from '../server/db';
import worker from '../server/index';
import { flushOutbox, sendMail } from '../server/mail';
import { memoryD1 } from './memory-db';

const realFetch = globalThis.fetch;
const env = {
  DB: memoryD1(),
  APP_ORIGIN: 'http://localhost',
  CRON_SECRET: 'secret-test',
} as unknown as { DB: never; RESEND_API_KEY?: string; MAIL_FROM?: string };

const database = new DB(env.DB);

function stubFetch(status: number) {
  const calls: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: unknown, init: unknown) => {
    calls.push({ url: String(url), init: init as RequestInit });
    return new Response(status === 200 ? '{"id":"x"}' : 'refus', { status });
  }) as typeof fetch;
  return calls;
}

async function outbox() {
  return database.all<{ to_email: string; status: string; attempts: number; error: string | null; sent_date: string | null }>(
    'SELECT to_email, status, attempts, error, sent_date FROM outbox ORDER BY created_date',
  );
}

test('sans clé Resend, le message attend dans outbox sans partir', async () => {
  // Premier appel : ensureSchema crée les tables sur ce binding.
  await worker.fetch(new Request('http://localhost/api/health'), env as never);

  const saved = await sendMail(env as never, database, { to: 'lecteur@bordero.test', subject: 'Test', body: 'Bonjour' });
  assert.equal(saved.queued, true);

  const result = await flushOutbox(env as never, database);
  assert.deepEqual(result, { sent: 0, failed: 0, pending: 1 });

  const [row] = await outbox();
  assert.equal(row.status, 'en_attente');
  assert.equal(row.attempts, 0);
});

test('avec une clé, le cron envoie la file et marque le message envoyé', async () => {
  env.RESEND_API_KEY = 'cle-test';
  env.MAIL_FROM = 'Bordero <test@bordero.test>';
  const calls = stubFetch(200);
  try {
    const result = await flushOutbox(env as never, database);
    assert.deepEqual(result, { sent: 1, failed: 0, pending: 0 });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.match(String((calls[0].init.headers as Record<string, string>).Authorization), /^Bearer cle-test$/);

    const [row] = await outbox();
    assert.equal(row.status, 'envoye');
    assert.equal(row.attempts, 1);
    assert.ok(row.sent_date);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('un échec est retenté 3 fois au maximum puis laissé de côté', async () => {
  const calls = stubFetch(500);
  try {
    const saved = await sendMail(env as never, database, { to: 'echec@bordero.test', subject: 'Test', body: 'Bonjour' });
    assert.equal(saved.queued, true);

    const first = await flushOutbox(env as never, database);
    assert.deepEqual(first, { sent: 0, failed: 1, pending: 1 });
    const second = await flushOutbox(env as never, database);
    assert.deepEqual(second, { sent: 0, failed: 1, pending: 0 });

    const third = await flushOutbox(env as never, database);
    assert.deepEqual(third, { sent: 0, failed: 0, pending: 0 });
    assert.equal(calls.length, 3);

    const row = (await outbox()).find((line) => line.to_email === 'echec@bordero.test');
    assert.equal(row?.status, 'echec');
    assert.equal(row?.attempts, 3);
    assert.match(String(row?.error), /^500 /);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('la route cron envoie la file, et seulement avec le secret', async () => {
  await database.run(
    "INSERT INTO outbox (id, to_email, from_name, subject, body, status, error, attempts, created_date) VALUES (?, ?, ?, ?, ?, 'en_attente', NULL, 0, ?)",
    'cron-1',
    'cron@bordero.test',
    null,
    'Relance',
    'Bonjour',
    new Date().toISOString(),
  );

  const refused = await worker.fetch(new Request('http://localhost/api/cron/envoyerEmails', { method: 'POST' }), env as never);
  assert.equal(refused.status, 401);

  const calls = stubFetch(200);
  try {
    const response = await worker.fetch(
      new Request('http://localhost/api/cron/envoyerEmails', { method: 'POST', headers: { 'X-Cron-Secret': 'secret-test' } }),
      env as never,
    );
    assert.equal(response.status, 200);
    const body = (await response.json()) as { sent: number; failed: number; pending: number };
    assert.deepEqual(body, { sent: 1, failed: 0, pending: 0 });
    assert.equal(calls.length, 1);
  } finally {
    globalThis.fetch = realFetch;
  }
});
