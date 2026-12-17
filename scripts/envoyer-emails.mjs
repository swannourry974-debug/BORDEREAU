// Envoie les e-mails en attente dans `outbox` via la route cron de production.
// Utilisation : node scripts/envoyer-emails.mjs [url]
// La clé CRON_SECRET est lue dans l'environnement, sinon dans .env.local.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const target = (process.argv[2] || process.env.BORDERO_URL || 'https://bordero-g0bqxs.freebuff.site').replace(/\/$/, '');

function readEnvLocal(key) {
  const file = path.join(root, '.env.local');
  if (!fs.existsSync(file)) return '';
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && m[1] === key) return m[2].replace(/^['"]|['"]$/g, '');
  }
  return '';
}

const secret = process.env.CRON_SECRET || readEnvLocal('CRON_SECRET');
if (!secret) {
  console.error('CRON_SECRET manquant : ajoutez-le dans .env.local ou dans l\'environnement.');
  process.exit(1);
}

const response = await fetch(`${target}/api/cron/envoyerEmails`, {
  method: 'POST',
  headers: { 'X-Cron-Secret': secret },
});
const text = await response.text();
let payload = null;
try { payload = JSON.parse(text); } catch { /* réponse non JSON */ }

if (!response.ok) {
  console.error(`Échec HTTP ${response.status} : ${text.slice(0, 300)}`);
  process.exit(1);
}

console.log(`Envoyés : ${payload?.sent ?? 0} · Échecs : ${payload?.failed ?? 0} · En attente : ${payload?.pending ?? 0}`);
if ((payload?.failed ?? 0) > 0) {
  console.error('Des envois ont échoué. Sans clé Resend valide, ou si l\'expéditeur n\'est pas autorisé, les messages restent dans outbox.');
  process.exit(2);
}
