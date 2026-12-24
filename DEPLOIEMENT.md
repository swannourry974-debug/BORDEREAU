# Bordero sans Base44 — mode d'emploi

L'application ne dépend plus de la plateforme Base44 : les pages parlent à notre
propre backend (`server/`), servi sur la même origine que le site. Le domaine
`thebordero.com` pointe vers ce déploiement unique.

## Ce qui a été remplacé

| Base44 | Remplaçant |
| --- | --- |
| Comptes / mots de passe | `server/auth.ts` — PBKDF2 120 000 itérations, cookie `HttpOnly` + `SameSite=Lax` + `Secure` hors localhost, sessions en base, réinitialisation par e-mail |
| Base de données | D1 (Cloudflare) / SQLite local, table `entity_rows` (un enregistrement = un document JSON) |
| Règles d'accès (RLS) | Les RLS des 21 entités sont rejouées côté serveur + `server/policies.ts` (champs financiers, rôles, validations) |
| Fonctions (44) | Les fichiers `base44/functions/*/entry.ts` sont réutilisés tels quels via `server/sdk.ts` |
| Fichiers / images | R2 (`FILES`) via `/api/storage/upload` et `/api/files/:clé` |
| SDK `@base44/sdk` côté navigateur | `src/api/localClient.js` (même surface : `entities`, `auth`, `functions`, `integrations`) |

## Lancer en local

```bash
npm install
npm run server:dev     # backend + site construit sur http://localhost:8787
```

Pour développer avec le rechargement à chaud du front : `npm run server:dev` dans
un terminal, `npm run dev` dans un autre (Vite proxifie `/api` vers `:8787`).

Variables utiles (facultatives en local) :

- `ADMIN_EMAILS` — adresses créées avec le rôle `admin` (séparées par des virgules).
- `ALLOW_SIGNUP=false` — ferme les inscriptions publiques.
- `RESEND_API_KEY` + `MAIL_FROM` — envoi réel des e-mails. Sans clé, les messages
  sont mis en file dans la table `outbox` (consultable, rien n'est perdu).
- `BETA_NOTIFY_EMAIL` — adresse prévenue à chaque inscription bêta-testeurs.
  Par défaut : `contact.swangroupe@gmail.com`.
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — paiement.
- `CRON_SECRET` — protège `/api/cron/:nom`.
- `GOOGLE_BOOKS_API_KEY` — clé Google Books pour le prix TTC par ISBN
  (facultative : sans clé, le prix reste vide et se saisit à la main).
- `ISBNDB_API_KEY` — clé ISBNdb facultative (reliure et prix conseillé).
  En local, ces deux clés peuvent être mises dans `.env.local` ; le serveur
  local les lit sans les exposer au navigateur.
- `TRUST_PROXY=true` — n'activez cette variable que si un proxy que vous
  contrôlez écrit `CF-Connecting-IP` ou `X-Forwarded-For` (voir ci-dessous).

### Limitation des tentatives et `TRUST_PROXY`

Les limites de connexion, d'inscription et de mot de passe oublié rangent
chaque client dans un seau. Le seau vient de l'adresse IP lue dans
`CF-Connecting-IP` (prioritaire) puis dans `X-Forwarded-For`. Ces en-têtes
sont écrits par le client : l'application ne les lit que si
`TRUST_PROXY=true`.

Mettez `TRUST_PROXY=true` seulement quand les requêtes passent par un proxy
que vous contrôlez et qui remplace ces en-têtes (Cloudflare, ou un reverse
proxy devant le Worker). Sinon un client peut choisir son seau et contourner
les limites.

Si la variable est absente ou différente de `true`, les deux en-têtes sont
ignorés : tous les clients partagent alors un seul seau, nommé `local`. Les
limites restent actives, mais un attaquant peut les épuiser pour tout le
monde et bloquer la connexion des autres pendant la fenêtre.

Pour l'IPv6, la clé est le préfixe /64 : toutes les adresses d'un même /64
partagent donc un seul seau.

## Déployer

Site créé sur Freebuff Sites : `sites.json` contient l'ID et les URLs.

- Preview : https://bordero-g0bqxs-preview.freebuff.site
- Production : https://bordero-g0bqxs.freebuff.site

1. `npm run build:all` produit `dist/` (site) et `server-dist/worker.mjs` +
   `sites.manifest.json` (Worker).
2. Base D1 et bucket R2 créés (bindings `DB` et `FILES`) pour preview et production.
3. Auth activée (Sign in with Freebuff) pour preview et production.
4. Déployer le manifeste via `sites_deploy`, puis renseigner les secrets
   (aucune clé dans le code).
5. Pour pointer `thebordero.com` vers le déploiement, configurez un CNAME chez
   votre registrar pointant vers `bordero-g0bqxs.freebuff.site` (ou le
   sous-domaine fourni par l'hébergeur).

## Reprise des données

### 1. Exporter depuis Base44

Les données Base44 ne sont pas accessibles par API. Depuis le tableau de bord
Base44, exportez chaque entité en CSV (ou ZIP contenant des CSV) et placez les
fichiers dans `bordero/out/csv-base44/`.

### 2. Exporter depuis Bordero (sauvegarde / migration inverse)

Le backend expose un endpoint d'export CSV pour les administrateurs :

```
GET /api/export/:entité    → fichier CSV (Content-Disposition: attachment)
```

Exemple : `curl -b cookies.txt http://localhost:8787/api/export/Commande -o Commande.csv`

Un script local exporte toutes les entités d'un coup :

```bash
node scripts/export-csv.mjs                 # toutes les entités → out/csv/
node scripts/export-csv.mjs Commande         # une seule entité
node scripts/export-csv.mjs --out /tmp/csv  # répertoire personnalisé
```

### 3. Importer dans Bordero

```bash
node scripts/import-csv.mjs <entité> <fichier.csv> [--id-col id]
```

L'import utilise `upsertRaw` et préserve les identifiants d'origine, ce qui
conserve les liens entre commandes, missions et relais. Les types sont détectés
automatiquement (nombres, booléens, objets JSON).

Les données et les comptes Base44 ne sont pas accessibles par API : il faut
exporter les entités en CSV depuis Base44, puis les réimporter.

Les mots de passe Base44 (dont les connexions Google) ne sont pas transférables :
chaque personne définit le sien via « Mot de passe oublié » sur `/login`.

## Activer l'envoi réel des e-mails (Resend)

Sans clé, chaque message (alerte d'inscription bêta, réinitialisation de mot de
passe) reste dans la table `outbox` avec le statut `en_attente`. Rien n'est
perdu. Dès que la clé existe, les nouveaux messages partent tout de suite ;
il reste à vider la file existante.

1. Créer un compte Resend sur https://resend.com avec l'adresse
   `contact.swangroupe@gmail.com` (celle qui reçoit les alertes bêta).
2. Expéditeur : deux options.
   - Pour un premier essai, sans domaine : Resend accepte
     `Bordero <onboarding@resend.dev>`, mais n'envoie qu'à l'adresse du
     compte Resend (`contact.swangroupe@gmail.com`). Mettre alors
     `MAIL_FROM` = `Bordero <onboarding@resend.dev>`.
   - Pour un envoi vers n'importe qui : ajouter le domaine `thebordero.com`
     dans https://resend.com/domains, poser les enregistrements DNS
     (SPF/DKIM) chez le registrar, puis garder `MAIL_FROM` =
     `Bordero <noreply@thebordero.com>`.
3. Créer une clé dans https://resend.com/api-keys et la copier.
4. Dans Freebuff : Sites → Bordero → production → Secrets, ajouter :
   - `RESEND_API_KEY` = la clé Resend ;
   - `MAIL_FROM` = l'expéditeur choisi à l'étape 2 ;
   - `BETA_NOTIFY_EMAIL` = `contact.swangroupe@gmail.com` (facultatif, c'est déjà
     la valeur par défaut) ;
   - `CRON_SECRET` est déjà en place sur la production ; la même valeur est dans
     `.env.local` (non versionné) pour le script ci-dessous.
5. Vider la file d'attente : `node scripts/envoyer-emails.mjs`
   (ou `curl -X POST https://bordero-g0bqxs.freebuff.site/api/cron/envoyerEmails -H "X-Cron-Secret: …"`).
   La réponse donne `sent`, `failed` et `pending`. Un message encore en attente
   après 3 essais échoue définitivement : vérifier la clé et l'expéditeur.

Après chaque modification des secrets, `node scripts/envoyer-emails.mjs`
permet de revérifier l'état de la file.

## Ce qui reste à brancher

- Clé d'e-mail (Resend) : à ajouter dans les secrets (voir ci-dessus).
- Stripe : clés live + endpoint webhook `/api/functions/stripeWebhook`.
- Google Analytics : le connecteur Base44 n'est pas repris (`getConnection`
  répond 501).
- Tâches planifiées : appeler `/api/cron/:nom` avec l'en-tête `x-cron-secret`.
  Pour actualiser le format et le prix des livres par ISBN, appeler
  `POST /api/cron/synchroniserPrixIsbn` (corps facultatif
  `{ "limit": 50, "max_age_jours": 7 }`), par exemple une fois par jour.
  Le bouton « Synchroniser les prix maintenant » de l'onglet Catalogue livres
  lance la même synchronisation.
