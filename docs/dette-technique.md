# Dette technique et imperfections connues

> Registre vivant. Chaque session qui découvre un problème l'ajoute ici ; chaque session qui le corrige le passe en « Corrigé » avec la date et le commit.
> Dernière mise à jour : 13 décembre 2026.

Priorités : **P0** à traiter avant le prochain déploiement, **P1** dans les semaines qui viennent, **P2** quand on touche la zone concernée.

## Synthèse

| # | Sujet | Priorité | Zone |
|---|---|---|---|
| 1 | ~~Next.js 16.4.3 signalé vulnérable au build~~ (corrigé) | — | Dépendances |
| 2 | ~~Variables Meta / WhatsApp absentes sur Vercel~~ (corrigé) | — | Configuration |
| 3 | `pnpm test` cassé sous Node 22 | P1 | Outillage |
| 4 | Version de Node non fixée dans le dépôt | P1 | Outillage |
| 5 | 14 erreurs `react-hooks` (risque de bugs réels) | P1 | Frontend |
| 6 | Module Événements jamais testé sur une vraie base | P1 | Événements |
| 7 | Pas de limitation de débit sur la demande d'invitation publique | P1 | Sécurité |
| 8 | Deux fichiers de verrouillage (npm et pnpm) | P2 | Outillage |
| 9 | 184 autres erreurs ESLint (`any`, apostrophes) | P2 | Qualité |
| 10 | Pas de tests automatisés pour Événements et Meta CAPI | P2 | Tests |
| 11 | Couverture Facebook et canevas de branding à finaliser | P2 | Marketing |
| 12 | Paiement Premium sans crédits IA ; « Dossier financement enrichi » annoncé en Premium mais identique à Business | P1 | Paiements / Marketing |
| 13 | ~~Réservation de code promo gardée par un paiement abandonné~~ (corrigé, voir `conference-s1/risques-demo.md` R3) | — | Paiements |

## Détail

### 1. Next.js 16.4.3 signalé vulnérable — CORRIGÉ (Next.js 16.5.1)

- **Constat** : `pnpm build` affiche un avertissement `SecurityFatalError` : la version installée de Next.js a une faille connue. Le build réussit quand on le relance, mais la faille reste.
- **Correction** : mettre Next.js à jour avec la commande que Next propose (`next upgrade`), relancer `pnpm build`, vérifier les pages principales et le paiement FlexPay.

### 2. Variables d'environnement manquantes sur Vercel — CORRIGÉ (13/12/2026)

Pixel, API Conversions et WhatsApp configurés. Test du 13/12/2026 : `Lead` reçu par le serveur et dédoublonné avec le navigateur. Penser à retirer `META_TEST_EVENT_CODE` après les tests.


Le code du module Événements est en production, mais ces fonctions restent inactives tant que les variables ne sont pas définies dans Vercel :

| Variable | Rôle | Secrète |
|---|---|---|
| `NEXT_PUBLIC_META_PIXEL_ID` | Pixel Meta sur les pages marketing | Non |
| `META_CAPI_ACCESS_TOKEN` | API Conversions (événements `Lead`, `Purchase`) | **Oui** |
| `META_TEST_EVENT_CODE` | Facultatif, pour tester dans le Gestionnaire d'événements | Non |
| `NEXT_PUBLIC_ELMES_WHATSAPP` | Numéro WhatsApp ELMES, format `243XXXXXXXXX` | Non |

Sans le pixel et la CAPI, les publicités Meta ne peuvent pas optimiser sur les demandes d'invitation.

### 3. `pnpm test` cassé sous Node 22 — P1

- **Constat** : le script `test` utilise `--test-isolation=none`, une option qui n'existe qu'à partir de Node 23. Sous Node 22 (version des sessions cloud), la commande échoue avant de lancer les tests.
- **Contournement vérifié** (17/17 tests passent) :
  ```bash
  node --test --experimental-test-isolation=none tests/payments/*.test.mjs tests/security/*.test.mjs
  ```
- **Correction** : soit exiger Node 23+ (voir point 4), soit utiliser l'option `--experimental-test-isolation=none` dans `package.json`.

### 4. Version de Node non fixée — P1

- **Constat** : pas de `.nvmrc`, pas de champ `engines`, pas de `packageManager` dans `package.json`. Chaque machine (Vercel, session cloud, poste local) peut tourner avec une version différente, ce qui explique le point 3.
- **Correction** : ajouter `engines.node`, `packageManager: "pnpm@10.x"` et un `.nvmrc`, puis aligner la version Node dans les réglages Vercel.

### 5. Erreurs `react-hooks` — P1

Ces règles signalent des comportements qui peuvent produire des rendus en boucle, des valeurs instables ou des écarts serveur/client. À corriger en priorité parmi les erreurs de lint.

| Règle | Fichier | Ligne |
|---|---|---|
| `purity` | `src/app/(admin)/clients/[code]/PromotionAudienceClient.tsx` | 79 |
| `purity` | `src/app/(admin)/immobilisations/ImmobilisationsClient.tsx` | 96 |
| `purity` | `src/components/calendar/Calendar.tsx` | 102 |
| `set-state-in-effect` | `src/components/auth/CustomerSearch.tsx` | 42 |
| `set-state-in-effect` | `src/components/auth/ProductSearch.tsx` | 41 |
| `set-state-in-effect` | `src/components/auth/UserSearch.tsx` | 30 |
| `set-state-in-effect` | `src/components/calendar/Calendar.tsx` | 43 |
| `set-state-in-effect` | `src/components/header/NotificationDropdown.tsx` | 68 |
| `set-state-in-effect` | `src/context/ThemeContext.tsx` | 26 |
| `set-state-in-effect` | `src/layout/AppSidebar.tsx` | 316 |
| `refs` (×2) | `src/components/ecommerce/MonthlySalesChart.tsx` | 50 |
| `refs` (×2) | `src/components/ecommerce/MonthlyTarget.tsx` | 108 |

`purity` = appel à `Date.now()` / `Math.random()` pendant le rendu : déplacer le calcul côté serveur ou dans un état initial (comme fait dans `src/lib/events/data.ts`).

### 6. Module Événements jamais vérifié avec des données réelles — P1

- **Constat** : le build passe, mais les sessions cloud n'ont pas accès à MongoDB. Les pages `/evenements`, `/evenements/[slug]`, `/evenements/invitation/[code]` et l'administration `/platform/evenements` n'ont jamais été affichées avec de vraies données.
- **À tester manuellement après déploiement** :
  1. Créer un événement (brouillon), l'ouvrir, vérifier qu'il apparaît sur `/evenements`.
  2. Faire une demande d'invitation depuis un téléphone, vérifier l'événement `Lead` dans le Gestionnaire d'événements Meta (avec `META_TEST_EVENT_CODE`).
  3. Inviter par WhatsApp et par SMS, ouvrir le lien, confirmer, scanner le QR, pointer la présence.
  4. Payer un pack avec le même numéro : la demande doit passer en `CUSTOMER` et un `Purchase` doit partir.
  5. Reporter puis annuler un événement : le message doit s'afficher et l'adresse ne doit plus être visible.

### 7. Pas de limitation de débit sur `requestInvitation` — P1

- **Constat** : l'action publique `requestInvitation` (`src/actions/events.actions.ts`) est protégée par un champ piège (`website`), une vérification du format du numéro et un dédoublonnage par numéro et par événement. Rien ne limite le nombre de demandes par adresse IP : un robot peut remplir la liste avec des numéros inventés.
- **Correction** : limiter par IP et par période (par exemple 5 demandes par heure) avec un petit compteur MongoDB à expiration (index TTL), sans nouvelle dépendance.

### 8. Deux fichiers de verrouillage — P2

- **Constat** : `package-lock.json` et `pnpm-lock.yaml` sont tous les deux suivis par Git. Le projet utilise pnpm ; le fichier npm peut installer d'autres versions si quelqu'un lance `npm install`, et Vercel peut choisir le mauvais gestionnaire.
- **Correction** : supprimer `package-lock.json` après avoir vérifié que Vercel installe bien avec pnpm. Le dernier `pnpm install` a aussi réécrit `pnpm-lock.yaml` avec des avertissements de dépendance `supports-color` sans conséquence.

### 9. Autres erreurs ESLint — P2

`pnpm lint` (13/12/2026) : **198 erreurs et 32 avertissements dans 56 fichiers**, toutes antérieures au module Événements (les fichiers Événements sont propres).

| Règle | Nombre |
|---|---|
| `@typescript-eslint/no-explicit-any` | 160 |
| `react/no-unescaped-entities` | 24 |
| `react-hooks/*` (voir point 5) | 14 |

Corriger par zone quand on y travaille, plutôt qu'en une seule passe.

### 10. Tests automatisés manquants — P2

Seuls `tests/payments` et `tests/security` existent. Aucun test pour :

- `generateInviteCode` / `normalizeInviteCode` (`src/lib/events/invitation.ts`) ;
- le hachage et le format des événements Meta (`src/lib/meta/capi.ts`) ;
- le passage en `CUSTOMER` après paiement (`src/lib/events/conversion.ts`).

Ce sont des fonctions pures ou faciles à simuler : bons candidats pour `node --test`.

### 11. Marketing — P2

- Les emplacements photo du canevas de branding (https://claude.ai/artifact/1ptY2PYqBXT752bTuNjwgx) sont encore vides : y déposer les images de `marketing/sources/higgsfield/`.
- La couverture Facebook est recadrée différemment sur mobile : vérifier sur un téléphone que le visage et le logo restent visibles, sinon recentrer le gabarit `marketing/sources/gabarits/page-facebook/cover2.html`.

### 12. Premium sans crédits IA — P1 (bloquant P1)

- **Constat** : un paiement Premium (création ou montée en gamme) n'écrit rien dans `aiCredits` ; seul le script `activate-premium` réservé à l'admin en donne. Le Conseiller IA reste vide tant que le client n'a pas rechargé. La page d'accueil annonce aussi un « Dossier financement enrichi » en Premium, alors que l'export est le même qu'en Business.
- **Correction prévue** : attribuer les crédits du pack dans `applyAnneePayment` et `applyUpgradePayment`, dans la même écriture que l'activation ; décider du nombre avec le fondateur. Retirer ou réaliser « enrichi ».

### 13. Réservation de code promo et paiements abandonnés — CORRIGÉ (13/12/2026)

- **Correction** : `claimPromoUseWithReclaim` (`src/actions/annees.actions.ts`) vérifie auprès de FlexPay, quand le quota semble atteint, les paiements en attente depuis plus de 20 minutes et rend leur place.

- **Constat** : depuis le 13/12/2026, une utilisation de code promo est réservée dès l'envoi du paiement. Elle est rendue si FlexPay répond « échec », si l'envoi échoue ou si l'exercice en attente est supprimé. Si FlexPay ne répond jamais, la place reste prise.
- **Correction prévue** : libérer les réservations des exercices `PENDING` de plus de 24 h (tâche planifiée ou vérification à l'ouverture de `/platform/promos`). En attendant, le compteur « utilisations » de l'admin compte aussi les paiements en cours.

## Notes d'environnement (pas de la dette, mais utile)

- Dans les sessions cloud, `NODE_OPTIONS` contient `--use-openssl-ca`, ce qui fait échouer les workers de `next build`. Lancer `NODE_OPTIONS= pnpm build`.
- Les images et sons Higgsfield sont servis par `d8j0ntlcm91z4.cloudfront.net` : utiliser l'environnement cloud « elmes-teka », qui autorise ce domaine.
- Le QR des invitations est injecté avec `dangerouslySetInnerHTML` : acceptable car le SVG est produit côté serveur par `qrcode` à partir d'une URL construite par le serveur. Ne jamais y passer une valeur fournie par l'utilisateur.

## Corrigé

| Date | Sujet | Commit |
|---|---|---|
| 13/12/2026 | Accueil : numéro Mobile Money demandé et prix réel affiché ; quota de code promo réservé atomiquement ; libellés des packs alignés sur le produit (prérequis S1) | commit « fix(onboarding): paiement, quota promo atomique et libellés des packs » |
| 13/12/2026 | Annulation de vente : demande du vendeur validée par le patron (prérequis S1) | commit « fix(ventes): annulation validée par le patron » |
| 13/12/2026 | Messages d'erreur du vendeur traduits ; pointage des invités déjà clients ; places du code promo libérées après un paiement abandonné | commit « Conférence S1 : documents de préparation et corrections pour la démo » |
| 13/12/2026 | Variables Meta / WhatsApp sur Vercel, API Conversions testée (Graph API v27.0) | `daaa14b` |
| 13/12/2026 | Next.js 16.4.3 → 16.5.1 (faille de sécurité publiée) | commit « fix(deps): Next.js 16.4.3 → 16.5.1 » |
