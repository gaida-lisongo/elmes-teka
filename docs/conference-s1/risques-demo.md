# Risques techniques pour la démonstration et les inscriptions du 19 décembre

> Audit de la codebase centré sur ce qui sera montré ou utilisé le jour J : vente en direct, dépense à valider,
> annulation, tableau de bord temps réel, pointage des invités, inscription et paiement Mobile Money avec le code `S1-01`.
> Registre vivant : chaque problème trouvé en répétition s'ajoute ici, chaque correction est datée avec son commit.
> Le registre général reste `docs/dette-technique.md`.

Dernière mise à jour : 13 décembre 2026.

## Synthèse

| # | Risque | Impact le jour J | Statut |
|---|---|---|---|
| R1 | Messages d'erreur du vendeur en codes techniques (`INSUFFICIENT_STOCK`…) | L'étape « stock insuffisant » de la démo afficherait un code illisible | 🟢 Corrigé 13/12 |
| R2 | Pointage refusé pour un invité qui a déjà payé son pack | Un client bloqué à l'entrée | 🟢 Corrigé 13/12 |
| R3 | Place du code promo bloquée par un paiement Mobile Money abandonné | « Quota atteint » affiché alors qu'il reste des places | 🟢 Corrigé 13/12 |
| R4 | Variables Pusher absentes ou fausses sur Vercel | Le tableau de bord ne se met pas à jour tout seul | 🟡 À vérifier en répétition |
| R5 | Connexion internet de la salle | Démo et paiements impossibles | 🟡 Routeur 4G + vidéo de secours |
| R6 | Lenteur au premier chargement (serveur froid, base éloignée) | Premières pages lentes devant la salle | 🟡 Ouvrir toutes les pages à 16:00 |
| R7 | Paiement FlexPay sans réponse (réseau opérateur) | L'inscrit attend sans savoir si c'est payé | 🟡 Procédure « Vérifier le paiement » |
| R8 | Code promo `S1-01` absent, expiré ou mal paramétré | Pas de réduction affichée sur place | 🟡 À vérifier dans `/platform/promos` |
| R9 | Accès de la salle mal saisi dans l'événement | Invités perdus | 🟡 Adresse à saisir |
| R10 | Données de démo incomplètes (stock, client, prix) | Vente impossible pendant la démo | 🟡 Créer le J-3 (`demonstration.md`) |
| R11 | Changement prévu du mot de passe MongoDB Atlas | Une variable `MONGO_URI` mal recopiée casse tout le site | 🟡 À faire avant la répétition du J-2 |

## Détail

### R1. Messages d'erreur du vendeur — CORRIGÉ (13/12)

- **Constat** : `src/actions/workspace.actions.ts` renvoyait le texte brut de l'erreur. Le vendeur voyait `INSUFFICIENT_STOCK`, `CLIENT_INVALID`, ou un message MongoDB.
- **Correction** : table `ERROR_MESSAGES` et fonction `failureMessage` dans le même fichier. Codes connus → phrase en français ; erreurs techniques → journalisées côté serveur, message simple à l'écran (« … Réessayez dans un instant. »).
- **À tester en répétition** : vendre plus que le stock → « Stock insuffisant pour un des produits. Vérifiez les quantités. »

### R2. Pointage d'un invité déjà client — CORRIGÉ (13/12)

- **Constat** : `checkInInvitation` (`src/actions/events.actions.ts`) n'acceptait que les statuts INVITED, CONFIRMED, ATTENDED. Un invité qui avait payé un pack avant l'événement (statut CUSTOMER) était refusé à l'entrée.
- **Correction** : CUSTOMER accepté, son statut est conservé (on enregistre seulement l'heure d'arrivée). La présence n'est écrite qu'une fois, même si deux personnes scannent le même QR au même moment, et l'événement Meta `EventAttended` ne part qu'une fois.

### R3. Places du code promo bloquées — CORRIGÉ (13/12)

- **Constat** : une utilisation du code est réservée dès l'envoi du paiement. Si l'inscrit ne valide jamais le PIN et que FlexPay ne répond pas, la place reste prise (dette n° 13).
- **Correction** : `claimPromoUseWithReclaim` (`src/actions/annees.actions.ts`). Quand le quota semble atteint, le serveur interroge FlexPay pour les paiements de ce code en attente depuis plus de 20 minutes : payé → exercice activé ; échoué ou sans réponse → place rendue. Puis il retente la réservation.
- **Limite** : si un paiement libéré aboutit quand même plus tard, il est compté : le quota peut alors dépasser de une place. Aucun client qui a payé n'est perdu.
- **Procédure sur place** : si « Le quota de ce code promo est atteint » s'affiche alors que moins de 10 personnes ont payé, attendre 20 minutes après le dernier paiement abandonné ou faire « Vérifier le paiement » sur les exercices en attente.

### R4. Temps réel (Pusher)

- **Constat** : si une des variables `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`, `NEXT_PUBLIC_PUSHER_KEY` ou `NEXT_PUBLIC_PUSHER_CLUSTER` manque sur Vercel, le code ne plante pas, mais rien ne se met à jour tout seul. Les sessions Claude n'ont pas accès aux variables Vercel : impossible de le vérifier d'ici.
- **Vérification** : en répétition, faire une vente sur le téléphone vendeur et chronométrer l'apparition sur le tableau de bord (attendu : moins de 5 secondes, sans recharger).
- **Plan B** : recharger la page du tableau de bord.

### R5. Internet de la salle

- Tester le Wi-Fi de la salle lors de la visite. Prévoir un routeur 4G ou un partage de connexion sur un autre opérateur, avec au moins 2 Go.
- Vidéo de secours de la démo enregistrée en répétition et stockée en local.

### R6. Premier chargement lent

- Vercel peut mettre quelques secondes à « réveiller » une page peu visitée, et chaque requête va jusqu'à la base MongoDB Atlas.
- À 16:00, ouvrir dans l'ordre : `/dashboard` (patron), `/commandes/{boutique}` et `/depenses/{boutique}` (vendeur), `/signup`, la page de l'événement, une page d'invitation. Garder les onglets ouverts.
- À mesurer en répétition : temps d'ouverture de chaque page. Si une page dépasse 5 secondes, noter ici et examiner la région du projet Vercel par rapport à celle d'Atlas.

### R7. Paiement FlexPay sans réponse

- Le paiement ne passe à « payé » que sur réponse de FlexPay (webhook) ou sur « Vérifier le paiement » dans `/annees`.
- **Procédure pour l'équipe** : si rien ne se passe 2 minutes après la saisie du PIN, ouvrir `/annees` avec l'inscrit et appuyer sur « Vérifier le paiement ». Si FlexPay répond « échec », relancer le paiement depuis la même page.
- Tant que FlexPay considère le paiement en attente, la page refuse un nouveau paiement (« Paiement déjà initié »). Ne pas créer un deuxième compte pour contourner : attendre la réponse.
- Noter chaque inscription sur une feuille papier (nom, téléphone, heure, payé oui/non) pour rattraper les cas après l'événement.

### R8. Code promo `S1-01`

- Vérifier dans `/platform/promos` : 20 %, 10 utilisations, période jusqu'au 22/12 18:30, statut actif.
- Tester l'URL du QR (voir `README.md`) : le code doit être prérempli et le prix réduit affiché à l'étape de paiement de l'accueil.

### R9. Adresse de la salle

- Saisir le lieu et l'adresse dans `/platform/evenements`, puis ouvrir une page d'invitation pour vérifier que l'adresse s'affiche.

### R10. Données de démonstration

- Voir `demonstration.md`. Une seule devise (CDF) pour tous les produits : une vente ne peut pas mélanger USD et CDF.

### R11. Mot de passe MongoDB Atlas

- Rotation déjà prévue (rappel des sessions précédentes). La faire **avant** la répétition, pas après.
- Changer le mot de passe de l'utilisateur Atlas, mettre à jour `MONGO_URI` dans Vercel, redéployer, puis refaire la répétition (une erreur de variable casserait tout le site).

## Hors du périmètre de la démo (ne pas traiter avant le 19/12)

Les autres points de `docs/dette-technique.md` (erreurs ESLint `any`, `pnpm test` sous Node 22, double fichier de verrouillage, crédits IA Premium) ne touchent pas les écrans utilisés le jour J. Les corriger maintenant ajouterait du risque sans bénéfice pour l'événement.

Ne pas ajouter de fonctionnalité au code entre le J-2 (répétition) et le jour J, sauf correction d'un problème trouvé en répétition.

## Répétition (J-2, sur la production)

| Étape | Attendu | Résultat | Remarque |
|---|---|---|---|
| Connexion patron (ordinateur) et vendeur (téléphone) | Moins de 5 s | | |
| Vente de 2 produits | Visible sur le tableau de bord en moins de 5 s sans recharger | | |
| Vente au-delà du stock | « Stock insuffisant pour un des produits… » | | |
| Dépense du vendeur | Apparaît dans la cloche du patron | | |
| Refus de la dépense | Disparaît de la cloche, statut refusé côté vendeur | | |
| Demande d'annulation avec motif | Apparaît dans la cloche avec le motif | | |
| Acceptation de l'annulation | Vente annulée, stock rendu | | |
| Inscription via le QR avec un vrai numéro Mobile Money | Code `S1-01` prérempli, prix réduit, paiement confirmé | | |
| Pointage d'une invitation (QR) | « Présence enregistrée » | | |
| Même scénario sur le routeur 4G | Identique | | |

## Corrections

| Date | Sujet | Commit |
|---|---|---|
| 13/12/2026 | R1, R2, R3 | « Conférence S1 : documents de préparation et corrections pour la démo » |
