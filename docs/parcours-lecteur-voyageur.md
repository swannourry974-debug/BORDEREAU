# BORDERO — Conception UI/UX des parcours Lecteur et Voyageur

> Document de conception (aucun code modifié). Il s'appuie sur l'application existante :
> routes, composants, entités et fonctions Base44 actuels.

---

## 0. Principes directeurs communs

| Principe | Règle concrète |
| --- | --- |
| Mobile d'abord | Colonne unique, largeur utile 480 px sur téléphone, mise en page tablette existante conservée. |
| Une décision par écran | Un seul bouton principal par écran, placé en bas (collant si la liste défile). |
| Carnet papier Bordero | Crème, bordeaux, or ; Playfair Display (titres), Cormorant Garamond (texte), Inter (interface), Special Elite (étiquettes). Réutiliser `CouponButton`, `bordero-action-primary`, `bordero-note` (tons valide / attente / alerte / transit). |
| Langage clair | Pas de « forfait », « ventilation », « escrow », « collecte batch » visibles. Un seul prix TTC, livraison incluse. |
| Réversibilité | Toute action sensible est annulable (retirer un livre, retirer une mission) ou confirmée par un récapitulatif. |
| États explicites | Chaque écran prévoit : chargement, vide, erreur, limite atteinte, attente de validation, succès. |
| Accessibilité | Cibles ≥ 44 px, libellés explicites (pas d'icône seule), contraste respecté, `aria-pressed` sur les sélections, focus visible. |
| Progression | Lecteur : points d'étape `CatalogueStepDots` (1 Recherche · 2 Choix · 3 Panier). Voyageur : stepper numéroté « 1/3, 2/3, 3/3 ». |

---

## 1. PARCOURS LECTEUR — « Recevoir des livres »

### 1.1 Objectif et promesse

Permettre à un lecteur de trouver un livre, choisir **où** le recevoir en un minimum d'écrans, payer un prix tout compris, puis suivre l'expédition sans avoir à chercher l'information.

**Point d'entrée :** carte « Profil Lecteur » de la page de présentation → `/landing-lecteur` → bouton « Chercher un livre » → `/catalogue`.
**Sortie réussie :** commande payée, puis livre remis au point relais (statut `livree`).

### 1.2 Vue d'ensemble du flux

```
[Landing Lecteur]
      │  Chercher un livre
      ▼
[1. Recherche /catalogue] ──(2 car. min.)──▶ [2. Résultats /catalogue/resultats?q=…]
                                                    │
                              Ajout direct (1 tap)  │  ou  sélection multiple (coche)
                                                    ▼
                                      [Feuille « Où livrer ? »]
                                      Pays → Ville → Point relais
                                      Mode : Express (défaut) | Collecte
                                      (format masqué, déduit du livre)
                                                    │  Ajouter au panier
                                                    ▼
[3. Panier récapitulatif ?modal=panier]
      │  Payer X €
      ▼
[4. Confirmation de commande]
      │  Suivre ma commande
      ▼
[5. Mes livres (/profil) + centre de notifications]
      ▲
      └─ Notifications à chaque changement de statut (application + e-mail)
```

### 1.3 Écran par écran

#### É1 — Recherche (`/catalogue`)

- **But :** lancer une recherche en une action.
- **Structure (haut → bas) :**
  1. Titre éditorial court (« Quel livre voulez-vous recevoir ? ») + sous-titre (1 phrase : « Cherchez un titre, un auteur ou un ISBN. »).
  2. Champ unique de recherche, texte d'aide « Titre, auteur ou ISBN ».
  3. Bouton principal « Rechercher » (actif à partir de 2 caractères).
  4. Lien secondaire « Scanner un ISBN » (ouvre `ISBNScanner`, remplit le champ et lance la recherche).
  5. Bloc « Dernière recherche » si une recherche existe (`catalogue_resume_search`).
  6. Bloc « Ma sélection » si des livres sont cochés (hors de cet écran : barre collante sur É2).
- **États :**
  - Vide : aucun message d'erreur, le champ a le focus.
  - Requête < 2 caractères : bouton inactif + aide « Saisissez au moins 2 caractères. »
  - Erreur réseau : bandeau `bordero-note` ton alerte « Recherche impossible pour le moment. Réessayer. »
- **Règle :** l'écran de saisie ne montre ni résultats, ni filtres, ni prix.

#### É2 — Résultats (`/catalogue/resultats?q=…`)

- **But :** choisir un ou plusieurs livres et les ajouter au panier **sans choisir de format**.
- **Structure par carte livre :**
  - Couverture, titre, auteur.
  - **Un seul prix** : « 18,40 € · livraison incluse » (ou « Prix indisponible — remboursé sur ticket » sans montant).
  - Une ligne de disponibilité : « Livraison à {ville} · {n} relais ».
  - **Aucun badge de format** (Poche / Broché / BD / Relié), aucun choix S / M / L.
  - Action : bouton « Ajouter » (ajout direct) + case de sélection multiple (coche) pour ajouter plusieurs livres d'un coup.
- **Suppression des formats :**
  - Le format est **déduit automatiquement** du livre (`format_livre` / `type` → `forfaitForType`), utilisé en interne pour le prix et le conditionnement. Il n'apparaît jamais à l'écran, ni sur la carte, ni dans le panier.
  - La jauge (`JaugeBlock`) et le comparatif de prix détaillé ne sont pas affichés sur la carte ; ils restent disponibles dans le détail si besoin (« Voir le détail du prix »).
- **Ajout direct (un tap) :**
  - Si une destination est mémorisée : ajout immédiat au panier + toast « Ajouté au panier · Voir le panier » (annuler possible 5 s).
  - Sinon : ouvre la feuille « Où livrer ? » (É2b), puis ajoute.
- **Sélection multiple :** barre collante en bas « Ajouter {n} livres au panier » → ouvre « Où livrer ? » une seule fois pour tout le lot.
- **États :**
  - Chargement : squelette de 3 cartes + « Recherche en cours… ».
  - 0 résultat : message clair + 2 actions : « Modifier la recherche », « Scanner un ISBN ».
  - Erreur : bandeau alerte + bouton « Réessayer » (conserve la requête).
  - Liste longue : la barre de sélection reste collante ; retour en haut après ajout.

#### É2b — Feuille « Où livrer ? » (remplace l'écran de commande actuel)

- **But :** poser **une seule question à la fois** et masquer le format.
- **Structure en 2 temps dans une feuille (bottom sheet) :**
  1. **Pays** (grille de boutons, 1 choix) → **Ville** (liste, 1 choix). La ville sélectionnée passe en surbrillance bordeaux.
  2. **Point relais** : liste avec nom, adresse courte, lien « Voir sur la carte » (ouvre l'itinéraire), horaires si disponibles. 1 choix.
  3. **Mode de livraison** : « Express » coché par défaut, avec prix et délai en une ligne ; « Collecte » en option secondaire repliée (« Moins cher, plus lent »). Un seul choix.
  4. Récapitulatif compact : destination, relais, mode, **Total tout compris** en gros, puis bouton principal « Ajouter au panier · {prix} ».
- **Ce qui disparaît de cet écran :** le sélecteur de format S/M/L, la jauge de forfait, la ligne « prix du livre / livraison » détaillée, les badges de ventilation, le comparatif chiffré. La ligne de prix unique suffit.
- **États :** aucun relais dans le pays → note « Aucun point relais dans ce pays pour le moment » + retour au choix du pays ; chargement des relais → 3 lignes squelettes ; erreur → « Points relais indisponibles. Réessayer. » ; bouton d'ajout inactif tant que ville, relais et mode ne sont pas choisis.
- **Mémoire :** la dernière destination (pays, ville, relais, mode) est proposée par défaut au prochain ajout.

#### É3 — Panier récapitulatif (`?modal=panier`)

- **But :** vérifier et payer en confiance.
- **Structure (haut → bas) :**
  1. En-tête : « Panier » + « {n} livre(s) » + fermer.
  2. **Ligne article simplifiée** (une par livre) : vignette, titre, auteur, « {Ville} · {Relais} · {Express|Collecte} », **un seul prix TTC**, lien « Retirer ». Pas de badge de format, pas de badge « forfait », pas de ventilation.
  3. Bloc total : « Total à payer » + montant en grand + une phrase : « Livraison incluse. Le paiement est conservé jusqu'à la remise de votre livre. »
  4. « Comment suivre ma commande ? » : suivi activé par défaut (notifications dans l'application + e-mail prérempli), avec possibilité de désactiver l'e-mail. Conservé en une seule ligne de réglage.
  5. Code promo repliable (« J'ai un code »), pas de bloc publicitaire permanent.
  6. Bouton principal collant « Payer {total} € » + mention « Paiement sécurisé ».
- **États :**
  - Panier vide : illustration légère + « Votre panier est vide. » + bouton « Chercher un livre ».
  - Validation en cours : bouton en chargement, double clic bloqué.
  - Prix ou disponibilité modifié : message clair, retour à l'article concerné.
  - Paiement refusé : message en clair + « Réessayer ».
- **Modifier un article :** « Retirer » avec annulation possible ; pas de changement de format (il n'existe plus à l'écran).

#### É4 — Confirmation de commande

- **But :** rassurer et orienter vers le suivi.
- **Structure :**
  1. Sceau / coche « Commande confirmée ».
  2. Numéro de commande (référence `BORD-…`) et date.
  3. Récapitulatif : livres, destination, point relais, mode, délai estimé.
  4. Bloc « Et maintenant ? » avec la frise des 5 étapes (Commande · Paiement · En route · Au relais · Remis) et la promesse « Vous recevrez une notification à chaque étape. »
  5. Bouton principal « Suivre ma commande » (ouvre la commande dans « Mes livres »), bouton secondaire « Continuer mes découvertes ».
- **États :** commande en attente de paiement (paiement non confirmé) → écran « Paiement en cours de confirmation » avec rappel e-mail, pas de fausse confirmation.
- **E-mail :** un e-mail de confirmation avec le même récapitulatif est envoyé si le suivi e-mail est activé.

#### É5 — Suivi et notifications

- **Où :**
  - **Dans l'application :** cloche dans l'en-tête (`AppHeader`) avec pastille du nombre non lu → feuille « Notifications » ; et badge sur « Mes livres » / l'onglet profil.
  - **Dans « Mes livres »** (écran existant `MesLivres`, profil) : carte par commande avec bandeau de statut, frise des étapes, détails repliables, code de retrait à 6 chiffres quand le livre est au relais (existant).
  - **Par e-mail :** même événements, avec lien vers la commande.
- **Contenu d'une notification :** icône, titre court, une phrase, titre du livre, horodatage, état lu / non lu ; appui → ouvre la commande concernée. Bouton « Tout marquer comme lu ». État vide : « Aucune notification pour le moment. »
- **Règles :**
  - Une notification par transition de statut, sans doublon (idempotence côté serveur).
  - Jamais de format affiché, jamais de jargon interne.
  - Le retrait au relais est l'événement le plus visible : code de retrait + adresse + horaires + délai limite.

**Matrice des notifications (Lecteur)**

| Événement (statut commande / mission) | Notification application | E-mail (si activé) | Action proposée |
| --- | --- | --- | --- |
| Commande payée (`payee`) | « Commande confirmée — {livre} » | « Votre commande est confirmée » | Voir ma commande |
| Mission prise en charge (`en_preparation`) | « Un voyageur a pris en charge {livre} » | « Votre livre est pris en charge » | Voir ma commande |
| Livre en route (`en_transit`) | « Votre livre est en route vers {ville} » | « Votre livre est en route » | Voir ma commande |
| Arrivé au point relais (`au_relais`) | « {livre} est disponible au relais {nom} » | « Votre livre est arrivé au point relais » | Voir le code de retrait et le relais |
| Livré (`livree`) | « Bonne lecture ! {livre} vous a été remis » | « Livraison confirmée » (existant `notifierLivraisonLecteur`) | Noter le voyageur |
| Litige (`litige`) | « Un point à vérifier sur {livre} » | « Nous vérifions votre commande » | Voir le détail |

- **Existant à réutiliser :** `notifierSuiviCommande` (déclenché à chaque changement de `statut`), `notifierLivraisonLecteur`, `alerterLecteurArrivee`, `MesLivres`, `HistoriqueCommandes`.
- **À ajouter :** un point de stockage des notifications dans l'application (ou dérivation depuis les événements de commande), la cloche et la feuille « Notifications », le compteur non lu. Les e-mails `payee` et « mission prise en charge » doivent partir **après validation de la mission voyageur** (voir parcours 2).

### 1.4 Ce qui change dans l'existant (Lecteur)

| Écran / fichier | Changement |
| --- | --- |
| `PanelCatalogue.jsx` | Ajout direct depuis la carte, conservation de la sélection multiple, barre collante. Retrait des mentions de format. |
| `BookCard.jsx` | Retirer le badge de type (format) et le badge de prix séparé → un prix TTC « livraison incluse ». |
| `AddToCartForm.jsx` | Devient la feuille « Où livrer ? » : suppression de la grille `FORMATS` et de la jauge ; format déduit automatiquement ; 1 prix tout compris ; mémorisation de la dernière destination. |
| `PanierCheckout.jsx` | Ligne article simplifiée (1 prix, 1 ligne destination), suivi en 1 réglage, total unique, bouton de paiement collant. |
| `MesLivres.jsx` / `Profil` | Ajout de la cloche/notifications et du badge non lu ; conserver la frise et le code de retrait. |
| `base44/functions/notifierSuiviCommande` | Vérifier la couverture des statuts `payee`, `en_preparation`, `en_transit`, `au_relais`, `livree` et l'absence de doublon. |

---

## 2. PARCOURS VOYAGEUR — « Organiser la livraison »

### 2.1 Objectif et promesse

Permettre à un voyageur de constituer sa valise (jusqu'à 10 missions), de voir où déposer chaque livre, de **prouver** que les livres sont bien les bons (scan ISBN) et que le vol à venir est réservé, puis d'obtenir un récapitulatif de dépôt clair. La validation déclenche l'information du lecteur et le suivi de performance.

**Point d'entrée :** espace voyageur → `/missions` (carnet de missions).
**Sortie réussie :** livres déposés et scannés au point relais, indicateurs mis à jour.

### 2.2 Vue d'ensemble du flux

```
[Missions /missions]
   │  Accepter (1 tap) — compteur Valise n/10
   ▼
[Carnet « Mes missions »] ──▶ [Fiche mission : détails + localisation]
   │  Valider mes missions (n)
   ▼
[Validation — 1/3 Vérifier les livres]  scan ISBN de chaque livre
   ▼
[Validation — 2/3 Preuve de réservation du vol]  fichier + villes + date future
   ▼
[Validation — 3/3 Récapitulatif & envoi]
   │  Envoyer pour vérification
   ▼
[En vérification] ──(validation admin)──▶ [Mission validée]
                                              │
                     ┌────────────────────────┼─────────────────────────┐
                     ▼                        ▼                         ▼
        [Récapitulatif de dépôt]   [E-mail automatique lecteur]   [Indicateurs actifs]
                     │
                     ▼
        [Dépôt au point relais : scan du code]
                     │
                     ▼
        [Dépôt confirmé] + mise à jour des indicateurs de performance
```

### 2.3 Règles métier du parcours

1. **Accepter n'exige plus un vol déjà validé.** L'acceptation crée une **réservation** (statut `acceptee`) qui bloque l'annonce pour les autres voyageurs.
2. **Plafond de la valise : 10 missions** (et quotas par zone / poids existants s'ils sont plus stricts). Compteur visible en permanence : « Valise 3/10 ».
3. **La validation est un préalable obligatoire** avant tout engagement définitif : scan ISBN de **chaque** livre accepté + preuve de réservation du vol à venir.
4. **Réservation limitée dans le temps :** 24 h pour envoyer les preuves (ou avant la date limite de la mission, si plus proche). Passé ce délai, la réservation expire et les annonces redeviennent disponibles (message clair au voyageur).
5. **Après validation :** la mission passe `engagee`, le lecteur reçoit un e-mail automatique, le récapitulatif de dépôt est disponible, les indicateurs de performance sont mis à jour au scan du relais.
6. **Statuts `MissionVoyageur` utilisés :** `disponible` → `acceptee` (réservée, preuves à fournir) → `engagee` (validée) → `deposee_relais` (scan relais) → `en_transit` → `livree` / `retiree`. Plus `expiree`, `annulee`.

### 2.4 Écran par écran

#### V1 — Missions (`/missions`)

- **But :** parcourir les annonces et remplir sa valise.
- **En-tête :**
  - Compteur de valise : « Valise 3/10 » avec jauge fine ; au plafond : « Valise complète (10/10) ».
  - Rappel du vol réservé s'il existe (ville de départ → ville d'arrivée, date).
  - Recherche par destination, filtres « Toutes · Ma destination · Mes missions » (existant).
- **Carte annonce (existant `CarnetAnnonce`) :**
  - Destination (titre), titre du livre, auteur · format · poids, point relais et ville, commission, jours restants.
  - Bouton « Accepter » (1 tap). Une fois acceptée : la carte passe dans « Mes missions » avec un numéro d'ordre (1 à 10).
  - Appui sur la carte → **Fiche mission** (V1b) : détails et localisation, même sans accepter.
- **Retour d'acceptation :**
  - Toast « Mission ajoutée à votre valise (3/10) · Annuler » (annulation possible 6 s).
  - Si plafond ou quota atteint : boutons « Accepter » désactivés + note « Valise complète : 10 livres maximum ».
  - Si la validation est déjà en cours : boutons d'acceptation désactivés + note « Validation en cours — nouvelles missions bientôt disponibles ».
- **Barre collante (si au moins 1 mission réservée) :** « Valider mes missions (3) → ». C'est le seul bouton principal de l'écran.
- **États :** chargement (squelettes de cartes), aucune annonce (« Aucune mission disponible pour le moment »), erreur de chargement (« Réessayer »), mission expirée (badge « Expirée », non acceptable).

#### V1b — Fiche mission (détails et localisation)

- **But :** tout savoir avant d'accepter ou de valider.
- **Structure (feuille plein écran ou page) :**
  1. Titre du livre, auteur, format, poids.
  2. **Localisation :** ville de destination, nom du point relais, adresse, mini-carte ou bouton « Voir sur la carte » (ouvre l'itinéraire), horaires d'ouverture si disponibles.
  3. Date limite de dépôt, commission, position dans la valise.
  4. Si réservée : bouton principal « Valider mes missions (n) », bouton secondaire « Retirer de ma valise ».
  5. Si non réservée : bouton principal « Accepter cette mission ».
- **Règle :** aucune donnée personnelle du lecteur n'est affichée (annonce anonyme).

#### V2 — Validation des missions (stepper 1/3 → 2/3 → 3/3)

- **Accès :** barre collante « Valider mes missions (n) » ou fiche mission.
- **En-tête :** « Validation de mes missions », stepper numéroté, mention « Obligatoire pour confirmer vos missions ».
- **Tant que les 3 étapes ne sont pas complètes, aucune mission n'est engagée, aucun e-mail n'est envoyé au lecteur, aucune commission n'est acquise.**

**Étape 1/3 — Vérifier les livres (scan ISBN)**

- **Structure :**
  - Liste des missions réservées (une ligne par livre) avec état : « À scanner » / « Vérifié » / « Non conforme ».
  - Pour chaque livre : bouton « Scanner l'ISBN » (ouvre `ISBNScanner`, caméra) + saisie manuelle à 13 chiffres en secours.
  - Après scan : carte de résultat avec le titre détecté. Si l'ISBN correspond au livre attendu : coche verte « ISBN vérifié ». Si l'ISBN est valide mais correspond à un autre livre : encadré alerte « Ce code ne correspond pas à « {titre attendu} ». Scannez la bonne édition ou retirez cette mission. » (validation bloquée pour ce livre).
  - ISBN invalide (clé EAN-13 fausse) : « Ce code ISBN n'est pas valide. Vérifiez les 13 chiffres. »
  - ISBN déjà utilisé pour un autre livre de la valise : « Cet ISBN est déjà vérifié pour un autre livre. »
  - Progression : « 2 livres sur 3 vérifiés ».
- **Action :** « Continuer » actif seulement quand **tous** les livres sont vérifiés.
- **États :** caméra refusée → la saisie manuelle reste disponible et mise en avant ; erreur réseau → « Vérification impossible. Réessayer. » ; retrait possible d'une mission non conforme depuis cette étape (rouvre la confirmation de retrait).
- **Note :** ce contrôle est différent du scan d'achat actuel (`ScanValidation`, ISBN + ticket de caisse). Réutiliser `ISBNScanner` et l'API d'enrichissement ISBN, pas le formulaire ticket.

**Étape 2/3 — Preuve de réservation du vol**

- **Structure (formulaire en une colonne) :**
  1. Rappel : « Joignez la preuve de votre réservation pour le vol à venir. »
  2. Ville de départ et ville d'arrivée (champs texte, préremplis si un vol est déjà déclaré).
  3. Date du vol (sélecteur de date, strictement dans le futur).
  4. Numéro de vol (optionnel) et nom du passager (prérempli avec le compte).
  5. Dépôt du justificatif : PDF, JPG, PNG (taille max indiquée) ; aperçu du fichier, bouton « Remplacer », « Supprimer ». Envoi privé (visible seulement par l'équipe de validation).
  6. Mention de confidentialité : « Votre justificatif sert uniquement à vérifier votre vol. Il n'est pas montré au lecteur. »
- **Règles de validation :**
  - Date passée → erreur « Choisissez une date de vol à venir. »
  - Date postérieure à la date limite de dépôt d'une mission → avertissement « Votre vol arrive après la date limite de {livre}. Retirez cette mission ou choisissez un autre vol. »
  - Fichier manquant ou format refusé → erreur ciblée.
- **Action :** « Continuer ».
- **États :** envoi du fichier en cours (barre de progression), échec d'envoi (« Réessayer »), fichier trop lourd (message + limite).
- **Réutilisation :** logique de `FormulaireVol` (upload, date future, compteur de tentatives), présentée ici dans le tunnel de validation.

**Étape 3/3 — Récapitulatif et envoi**

- **Structure :**
  1. Récapitulatif : liste des livres (titre, ISBN vérifié), vol (villes, date, justificatif joint), destination et point relais des dépôts, commission totale.
  2. Case à cocher obligatoire : « Je confirme détenir ces livres et avoir une réservation de vol valide pour ce trajet. »
  3. Bouton principal « Envoyer pour vérification » + bouton secondaire « Retour ».
  4. Note : « Après validation, le lecteur est prévenu automatiquement et vous recevez votre récapitulatif de dépôt. »
- **Après envoi :**
  - Écran « En vérification » : coche d'attente, « Vos missions sont réservées pendant la vérification (24 h maximum). »
  - Si la vérification est automatique : passage direct à l'écran « Mission validée ».
  - Si la vérification est faite par l'admin (existant `AdminValidationVoyageurs`) : la décision met à jour l'écran.
  - Refus : message + motif, bouton « Corriger et renvoyer » ; les missions restent réservées jusqu'à la date limite prévue.

#### V3 — Mission validée : récapitulatif de dépôt

- **Déclenchement :** dès que la validation est acceptée. S'affiche en plein écran (succès) et reste accessible depuis chaque mission (`MissionEnCoursCard`, onglet « Mes missions »).
- **Structure :**
  1. Titre « Missions validées — récapitulatif de dépôt », compteur « {n} livres à déposer ».
  2. **Par point relais :** nom, adresse, horaires, lien « Ouvrir l'itinéraire », date limite de dépôt.
  3. Liste des livres à déposer (titre, auteur, ISBN vérifié) avec code visuel Bordero / QR à présenter au relais (existant `genererQrCommande`, visuel Bordero).
  4. Liste de contrôle : ☐ livres vérifiés ☐ réservation de vol validée ☐ carton/sac ☐ QR ou étiquette Bordero.
  5. Boutons : « Télécharger le récapitulatif » (PDF ou partage) et « J'ai compris ».
  6. Bandeau d'information : « Le lecteur a été prévenu automatiquement. Vous recevrez une confirmation quand le relais aura scanné votre dépôt. »
- **E-mail automatique au lecteur (contenu cible) :**
  - Objet : « Votre livre est pris en charge — {titre} ».
  - Corps : livre, destination, point relais, prochaine étape (« Vous serez prévenu quand il sera en route et disponible au relais »), lien vers « Mes livres ». Aucune donnée personnelle du voyageur (prénom ou « un voyageur Bordero »).
  - Déclenchement : une seule fois par mission, côté serveur, au moment de la validation (idempotent).
- **E-mail au voyageur :** récapitulatif de dépôt (même contenu que l'écran) + rappel J-1 avant la date limite.

#### V4 — Dépôt au point relais et mise à jour des indicateurs

- **Côté relais (existant `PanelScannerReal`) :** le relais scanne le code/QR Bordero du dépôt ; la réception est enregistrée (`recu_horodate`, statut commande et mission mis à jour).
- **Côté voyageur :**
  - Notification / carte : « Dépôt confirmé au relais {nom} · {date, heure} » ; la mission passe « Déposée » puis suit son acheminement.
  - **Indicateurs de performance mis à jour** (dans l'espace voyageur) :
    - Missions déposées dans les délais (dépôt scanné avant la date limite) / total.
    - Nombre de livres en cours de transport (max 10).
    - Commission : prévisionnelle → validée selon la règle existante (`VoyageurWallet`, libération à la remise).
    - Badges (existant `BADGES_CONFIG`, `getBadgesDebloques`).
    - Taux de validation (missions validées / missions réservées).
- **États :** dépôt hors délai → signalé, pénalité selon les règles existantes ; scan refusé par le relais → message et raison ; dépôt annulé → statut mis à jour.

### 2.5 Notifications et messages (Voyageur)

| Moment | Canal | Message clé |
| --- | --- | --- |
| Acceptation | Toast dans l'application | « Mission ajoutée à votre valise (n/10) · Annuler » |
| Réservation qui expire | Application + e-mail | « Il vous reste {x} h pour valider vos missions » puis « Missions libérées » |
| Validation refusée | Application + e-mail | Motif + « Corriger et renvoyer » |
| Validation acceptée | Application + e-mail | « Missions validées » + récapitulatif de dépôt |
| Rappel de dépôt | Application + e-mail (J-1) | Relais, adresse, horaires, date limite |
| Dépôt scanné au relais | Application | « Dépôt confirmé » + mise à jour des indicateurs |

### 2.6 Ce qui change dans l'existant (Voyageur)

| Élément | Changement |
| --- | --- |
| `accepterMissionAnnonce/entry.ts` | Retirer le refus « Vol voyageur validé requis » à l'acceptation. Créer la réservation (`acceptee`) avec échéance de validation. Ne plus envoyer l'e-mail lecteur ici. |
| `PanelMissions.jsx` | Compteur valise n/10, acceptation sans vol validé, barre collante « Valider mes missions (n) », états « en vérification », accès fiche mission. |
| `CarnetMissions.jsx` | Carte mission avec numéro d'ordre, action « Accepter » directe, appui → fiche détails/localisation. |
| `FormulaireVol.jsx` | Réutiliser la logique comme étape 2/3 du tunnel de validation (justificatif privé). |
| `ISBNScanner` | Réutiliser comme étape 1/3 (scan de chaque livre). |
| Nouveau composant | `ValidationMissions` (stepper 3 étapes) + `RecapitulatifDepot`. |
| Nouvelle fonction serveur (ou extension) | Vérifier les preuves, passer la mission en `engagee` après validation, envoyer l'e-mail lecteur, générer le récapitulatif de dépôt. Notifier une seule fois. |
| Relais / `PanelScannerReal` | Confirmer que le scan de dépôt met à jour `MissionVoyageur.statut = deposee_relais` et les indicateurs (dépôt dans les délais). |
| `Toast` d'annulation | Annulation de l'acceptation pendant 6 s (serveur : libération de l'annonce). |

---

## 3. Indicateurs de succès à mesurer

**Lecteur**
- Taux recherche → ajout au panier.
- Taux panier → paiement.
- Temps moyen entre recherche et paiement.
- Taux d'ouverture / clic des notifications de suivi.

**Voyageur**
- Taux de réservation → validation complète.
- Temps moyen entre acceptation et validation (cible < 24 h).
- Abandon par étape du stepper (livres / vol / envoi).
- Taux de dépôt scanné dans les délais.
- Nombre de missions validées par voyageur (plafond 10).

---

## 4. Ordre de mise en œuvre conseillé

1. **Lecteur — socle :** masquer les formats, simplifier la feuille destination et le panier, écran de confirmation.
2. **Lecteur — suivi :** cloche + centre de notifications dans l'application, vérification des e-mails sur tous les statuts.
3. **Voyageur — réservation :** accepter jusqu'à 10 sans vol validé, fiche mission avec localisation, compteur et échéance de validation.
4. **Voyageur — validation :** stepper 3 étapes (scan ISBN de chaque livre + preuve de vol), écran d'attente/refus.
5. **Voyageur — suite :** validation → e-mail lecteur automatique + récapitulatif de dépôt ; scan relais → statut + indicateurs.

### Points de vigilance

- **Conflit avec la règle actuelle :** `accepterMissionAnnonce` refuse actuellement l'acceptation sans vol validé. La nouvelle règle (réserver d'abord, valider ensuite) impose de modifier ce contrôle serveur et `PanelMissions.jsx`.
- **Ne pas confondre les deux scans :** `ScanValidation` actuel = achat (ISBN + ticket de caisse + montant). Le scan de validation des missions = vérification de chaque livre avant engagement.
- **Idempotence :** l'e-mail au lecteur et le récapitulatif de dépôt ne doivent partir qu'une fois, uniquement après validation.
- **Confidentialité :** le justificatif de vol est un fichier privé, accessible seulement au voyageur et à l'admin.
- **Expiration des réservations :** prévoir une tâche planifiée (comme `expirerMissionAnnonces`) pour libérer les missions réservées non validées.
