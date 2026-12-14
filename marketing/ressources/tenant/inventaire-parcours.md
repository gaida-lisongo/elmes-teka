# Inventaire des parcours du gestionnaire (tenant)

Étape 1 de la mission « ressources pédagogiques ». Périmètre : **gestionnaire uniquement**. Les écrans vendeur (saler) sont traités dans une autre session.

Ce document **complète** `marketing/ressources/inventaire-par-pack.md` (qui garde la liste S/B/P, les prix et la fiche pilote) : il garde ses identifiants, ajoute le détail des parcours lus dans le code, signale les écarts et prépare le test réel (étape 2). Colonne « Test » : état avant test. Les résultats de la passe 1 (ouverture des écrans) sont à la section 6.

Sources lues : `src/app/(admin)/**` (menu dans `layout.tsx`), `src/actions/*.ts`, `src/lib/payments/plans.ts` et `entitlements.ts`, `store-access.ts`, `src/content/guide.ts`, `public/guide/shots` (34 captures), `public/guide/videos` (8 vidéos).

## 1. Ce qui est gestionnaire, ce qui est vendeur

| Fonction | Gestionnaire | Vendeur | Traité ici |
|---|---|---|---|
| Compte, exercice, abonnement, profil | oui | non | oui |
| Boutiques, articles, agents, clients, promotions | oui | non | oui |
| Dashboard, notifications, parrainage | oui | non | oui |
| Immobilisations, fonds, journal, clôture | oui | non | oui |
| Liquidités, créances, dettes | oui | consultation et saisie (menu vendeur) | côté gestionnaire seulement |
| Stocks | vue d'ensemble `/stocks`, validation des demandes | demande d'approvisionnement `/stocks/[année]` | côté gestionnaire seulement |
| Dépenses | validation (cloche) | déclaration `/depenses/[année]` | validation seulement |
| Ventes | lecture (dashboard, journal, fiche boutique), validation des annulations (cloche) | caisse `/commandes/[année]` | validation des annulations seulement |
| Analyses, Conseiller IA | oui (selon pack) | non | oui |

Hors périmètre, à ne pas produire : S6 « Enregistrer une vente et remettre la facture » et tout ce qui se passe à la caisse.

## 2. Écarts à trancher avant publication

1. **Conseiller IA (à décider par vous).** `PLANS.PREMIUM.features` (plans.ts) annonce « Assistant et recommandations IA (à venir) » et « Préparation du financement (à venir) ». Or le code est livré : page `/advisor` (menu « IA CONSEILLER », visible en Premium), actions `getRecommendations` (5 crédits), `sendChatMessage` (2 crédits), `generateEnrichedDossier` (10 crédits), droit `ai: true` pour PREMIUM. Je ne publie rien sur P2, P3, P4 tant que vous n'avez pas tranché (corriger plans.ts, ou garder « à venir »).
2. **Recharge des crédits IA incomplète.** `initiateRecharge` (credits.actions.ts) ne lance aucun paiement : elle renvoie un numéro de commande fictif `RCH-…` (« Pour l'instant »). Packs prévus : 50 crédits = 2 USD, 200 = 6 USD, 500 = 12 USD. À confirmer au test.
3. **Page « Analyses » absente de l'inventaire et de PLANS.** `/intelligence` (menu INTELLIGENCE, Business et Premium) : prévision des ventes, segmentation RFM, benchmark des boutiques, alertes, score de solvabilité indicatif. Ajoutée ci-dessous sous B5. `plans.ts` ne la liste pas parmi les avantages Business.
4. **Capture manquante.** `guide.ts` référence `tenant-clients-audience`, absente de `public/guide/shots`. L'écran « choisir les clients et rédiger le SMS » n'a donc pas d'image dans le guide.
5. **Promotion : le guide est plus optimiste que le code.** Dans `sendPromotionSmsToCustomers`, la promotion n'est rattachée à un client (`Customer.promotions`) que si le SMS est **livré**. À la caisse, `createSale` n'applique que les promotions rattachées au client. Sans SMS livré, pas de réduction automatique. Et le champ « produits achetés minimum » compte le **total d'articles déjà achetés par le client** (lignes de ventes confirmées, payées ou livrées), pas la quantité du panier. Conséquence : le cas 2 de la fiche pilote (« 3 articles minimum pour pousser les achats en quantité ») est à réécrire. Le vendeur ne peut pas associer une promotion lui-même (`setCustomerPromotion` renvoie une erreur).
6. **Création de boutique : le guide dit trois champs, le code a deux étapes mortes.** `StoresClient` garde des libellés « Étape 2 : Paiement » et « Étape 3 : Vérification », mais `initiateStorePayment` répond désormais « La facturation est gérée par exercice comptable ». À vérifier à l'écran avant d'écrire la ressource.
7. **Plafond de boutiques** (`store-access.ts`) : Starter 1, Business 5, Premium illimité, les boutiques archivées libèrent leur place. Messages d'erreur exacts : « Créer plusieurs boutiques nécessite Business (jusqu'à 5) ou Premium (illimité). » et « Business permet jusqu'à 5 boutiques. Passez à Premium pour en ajouter d'autres. »
8. **Exports** : tout export exige un exercice **actif, payé, en cours** en Business ou Premium (`requireSubscriptionFeature`). Message : « Cette fonction nécessite Business ou Premium actif. » (Premium actif pour l'IA.) Le bouton Excel de la page Exercices est grisé en Starter.

## 3. Parcours par fonctionnalité

Légende des parcours : C créer, M modifier, A archiver ou supprimer, E exporter, Err erreurs fréquentes (messages lus dans le code). Chemin = menu du gestionnaire.

### Starter (valable aussi en Business et Premium)

| ID | Fonctionnalité | Chemin | Parcours (code) | Erreurs fréquentes | Captures / vidéo existantes | Test |
|---|---|---|---|---|---|---|
| S1 | Créer son compte | Site › Commencer (`/signup`) | C `createTenantAccount` en 3 étapes ; connexion `authenticateUser` ; mot de passe oublié `/recover` (`recoverAccount`) | doublon e-mail ou téléphone (`checkTenantIdentityAvailability`), mot de passe trop faible | public-signup ; pas de vidéo | à tester (lecture seule : pas de création de compte) |
| S2 | Ouvrir un exercice et payer | Profil › Exercices (`/annees`) | C `createAnnee` + `initiateAnneePayment` ; vérifier `verifyAnneePayment` ; relancer ; M dates `updateAnnee` (exercice non payé) ; A `deleteAnnee` (non payé, sans opération) ; activer `setActiveAnnee` ; clôturer `completeAnnee` | « Un exercice pour cette année calendaire existe déjà », « Seul un exercice en attente peut être payé », code promo invalide, téléphone invalide | tenant-annees, -create ; vidéo exercice | à tester sans paiement |
| S2b | Changer de formule (upgrade au prorata) | Exercices › « Gérer la formule » | `previewUpgradePrice`, `upgradeSubscription`, `verifyUpgradePayment` | « Choisissez une formule supérieure », « Abonnement expiré » | aucune | à tester jusqu'au prix affiché, sans payer |
| S3 | Boutiques | Points de ventes (`/stores`) | C `createStoreStep1` ; M `updateStore` ; A `archiveStore` ; associer articles `associateProductsWithStore`, retirer `removeProductFromStore` (quantité à zéro), `updateStoreProductQuantity` ; capital `addStoreCapital` / `update…` / `delete…` ; fiche boutique | plafond du pack, « L'exercice doit être actif » (capital) | tenant-stores, -create, -products, -capital, -detail ; vidéo points-de-vente | à tester |
| S4 | Catalogue d'articles | Articles (`/products`) | C `createProduct` (3 étapes : infos, tarification, présentation) ; M `updateProduct` ; A `archiveProduct` ; supprimer `deleteProduct` ; E `exportProductSales` (Business+) | désignation, catégorie, au moins un prix requis | tenant-products, -create ; vidéo article | à tester |
| S5 | Vendeurs (agents) | Agents (`/agents`) | C `createSalerWithUser` ou `createSalerFromUser` (utilisateur existant, `searchUsers`) ; affecter `assignSalerToStore` ; retirer `removeSalerFromStore` ; M `updateSalerUser` ; suspendre `updateSalerStatus` ; A `deleteSaler` | « Un utilisateur avec cet email ou téléphone existe déjà », « Cet agent est déjà enregistré » | tenant-agents, -create ; vidéo agents | à tester (un vendeur de test) |
| S7g | Valider une dépense (côté gestionnaire) | Cloche › dépenses | `reviewExpense`, liste `getTenantExpenses` | dépense déjà traitée | tenant-notifications ; vidéo depense (côté vendeur) | à tester seulement si une dépense en attente existe |
| S8g | Valider un approvisionnement et suivre le stock | Stock (`/stocks`), cloche | vue `/stocks` ; `reviewSupplyRequest`, `getTenantSupplyRequests` | demande déjà traitée | tenant-stocks, tenant-notifications ; vidéo stock | à tester |
| S8h | Valider une annulation de vente | Cloche | `reviewSaleCancellation`, `getTenantSaleCancellations` | absent du guide | tenant-notifications | à tester si une demande existe |
| S9 | Clients, promotions et SMS | Clients (`/clients`, `/clients/[code]`) | C `createPromotion` (désignation, description, code, réduction 0 à 100, minimum d'articles) ; M `updatePromotion` (statut actif ou inactif) ; A `archivePromotion` (détache les clients) ; retirer de tous `removePromotionFromAllCustomers` ; audience `getPromotionAudience` ; SMS `sendPromotionSmsToCustomers` (50 clients maximum par envoi, variables `{{name}} {{promotion}} {{code}} {{reduction}}`) ; crédits SMS `initiatePromotionRecharge` / `verifyPromotionRecharge` (par 30, 2 USD) | « Ce code de promotion existe déjà », « Réduction invalide », « Crédits insuffisants : N requis », « Message invalide ou variable non autorisée » | tenant-clients, -clients-promo ; **audience manquante** ; pas de vidéo | à tester jusqu'au formulaire ; envoi SMS exclu |
| S10 | Trésorerie | Liquidités, Créances, Dettes (par année), Fonds | Liquidités C/M/A `createLiquidite`… ; Créances C/M/A + « Recouvrée » `marquerRecouvree` ; Dettes C/M/A + « Remboursée » `marquerRemboursee` ; Fonds C/M/A `createFonds`… | champs obligatoires, exercice inactif | tenant-liquidites(-create), -creances, -dettes, -fonds | à tester |
| S11 | Immobilisations | Immobilisations | C `createImmobilisation` ; M ; A `deleteImmobilisation` | champs obligatoires | tenant-immobilisations(-create) | à tester |
| S12 | Tableau de bord et notifications | Dashboard | alertes, supervision par boutique (`StoreSupervision`), meilleurs clients, mises à jour Pusher ; cloche `NotificationDropdown` | aucune | tenant-dashboard, -notifications ; vidéo supervision | à tester |
| S13 | Journal et clôture | Journal, Clôture (`/comptabilite/*`) | lecture et filtres `getJournalOperations` ; E dossier PDF `exportDossierFinancement` (Business+) ; clôture `getClosureData` + `completeAnnee` | « Seul un exercice actif peut être clôturé » | tenant-journal, -cloture | à tester (ne pas clôturer l'exercice de démonstration) |
| S14 | Parrainage et codes promo | Dashboard › carte « Parrainez, payez moins » | lecture du code, partage WhatsApp, copie | aucune | tenant-referral | à tester |
| S15 (ajout) | Profil | Profil (`/profile`) | M `updateProfile` (pseudo, e-mail, téléphone, photo Cloudinary) ; matricule en lecture | doublon e-mail ou téléphone | aucune | à tester |
| S16 (ajout) | Premier démarrage (onboarding) | `/onboarding` | choix de l'activité, du pack, paiement du premier exercice | paiement échoué | aucune | à tester jusqu'au paiement exclu |

### Business (en plus)

| ID | Fonctionnalité | Parcours (code) | Erreurs fréquentes | Test |
|---|---|---|---|---|
| B1 | Jusqu'à 5 boutiques, comparées | `createStoreWithinPlan` (limite 5), fiche boutique, benchmark dans `/intelligence` | messages de plafond (écart n° 7) | à tester (limites non testables sans créer des boutiques : à demander) |
| B2 | Exporter le journal (Excel) | Exercices › bouton d'export, `exportAnneeJournal` | « nécessite Business ou Premium actif » | à tester |
| B3 | Exporter les ventes d'un article | Articles › « Ventes », `exportProductSales` | idem | à tester |
| B4 | Dossier de financement PDF | Journal › « Dossier PDF », `exportDossierFinancement` | idem | à tester |
| B5 (ajout) | Analyses (Intelligence commerciale) | `/intelligence` : prévision, RFM, benchmark, alertes, solvabilité | « Pack Business ou Premium requis », « Aucun exercice actif » | à tester |

### Premium (en plus)

| ID | Fonctionnalité | Parcours (code) | Test |
|---|---|---|---|
| P1 | Boutiques illimitées | `PLAN_STORE_LIMITS.PREMIUM = null` | à tester (lecture) |
| P2 | Conseiller IA : recommandations | `/advisor`, `getRecommendations` (5 crédits) | **bloqué : écart n° 1** |
| P3 | Conseiller IA : poser une question | `sendChatMessage` (2 crédits, 10 derniers échanges) | **bloqué : écart n° 1** |
| P4 | Dossier de financement enrichi | `generateEnrichedDossier` (10 crédits) | **bloqué : écart n° 1** |
| P5 (ajout) | Recharger ses crédits IA | `initiateRecharge` (incomplet, écart n° 2) | **bloqué : écart n° 1** |

## 4. Bilan

- **Existant dans l'inventaire d'origine : 22** (14 Starter, 4 Business, 4 Premium), dont S6 (vendeur, hors périmètre) : **21 côté gestionnaire**.
- **Ajouts** : S2b, S7g, S8g, S8h, S15, S16, B5, P5, soit 8 parcours gestionnaire que l'inventaire d'origine ne portait pas. S7g et S8g sont les moitiés gestionnaire de S7 et S8.
- **Total à tester : 29** (21 + 8), dont **4 bloqués** par la décision sur le Conseiller IA (P2, P3, P4, P5) : **25 testables**.
- Aucune vidéo existante ne couvre S9, S10, S11, S13, S14. Captures manquantes : audience de promotion, Exercices (export), Analyses, Profil, Journal (bouton Dossier PDF).

## 5. Garde-fous pour l'étape 2 (test réel)

- Compte : `claude-agent-tenant@elmes-test.dev`, mot de passe lu dans `CLAUDE_AGENT_TENANT_PASS`, jamais affiché ni écrit.
- Aucun paiement Mobile Money, aucun SMS envoyé, aucun compte créé, aucun pack activé.
- Ne pas clôturer l'exercice de démonstration. Ne pas supprimer d'exercice.
- Données de test autorisées : une promotion, un article, un vendeur de test, une boutique si le plafond le permet, toutes préfixées « TEST-DOC ».

## 6. Résultat de la passe 1 : ouverture des écrans (lecture seule)

Script : `scripts/guide/test-tenant.js`. Compte de démonstration Premium. Aucun formulaire validé. Preuves : `_tests/preuves/{ID}.png`, détail : `_tests/passe1.json`.

**31 écrans : 29 prêts, 2 absents, 0 en erreur.**

| Statut | Parcours |
|---|---|
| Prêt (écran ouvert, textes attendus présents) | S1 inscription, S1 mot de passe oublié, S16 premier démarrage, S12 dashboard, S15 profil, S2 exercices (liste et création), S3 boutiques (liste, création, articles associés, capital, fiche), S4 articles (liste et création), S5 agents (liste et création), S8 stock, S9 clients et création de promotion, S10 liquidités (liste et création), créances, dettes, fonds, S11 immobilisations (liste et création), S13 journal et clôture, B5 Analyses, P2 page Conseiller IA |
| Absent | S2b changer de formule : le bouton n'existe pas sur un exercice Premium (voulu, `AnneesClient.tsx`), non testable avec ce compte. S9 audience de promotion : le compte n'a aucune promotion, à créer en passe 2. |

Ce que la passe 1 ne prouve pas : que les actions fonctionnent (créer, modifier, archiver, exporter). Passe 2 : données « TEST-DOC ».

Constats : le menu dit « Articles » mais la page s'intitule « Produits et services » ; le menu Liquidités affiche l'année « 2026 - 2026 » ; le compte a 3 exercices (2026 Premium actif, 2025 Starter clôturé, 2020 Starter en attente avec paiement échoué) ; une erreur de console apparaît sur la création de promotion, l'audience et la création d'immobilisation (détail non lu).
