# Contenu pédagogique de la page : inventaire par pack

But : un commerçant ou un vendeur qui ne sait pas faire quelque chose (enregistrer une vente, lancer une promotion à -20 %…) trouve sur la page la ressource qui l'explique pas à pas, et s'en sort seul.

Pour chaque fonctionnalité : **3 cas d'utilisation**, chacun avec **une courte histoire**, puis **3 publications** : une image statique (le schéma des étapes), un GIF (les écrans qui défilent), une vidéo (la démonstration commentée).

Sources : `src/lib/payments/plans.ts` (packs et droits), `src/content/guide.ts` (parcours du centre de formation, étapes et captures réelles), `public/guide/shots` (34 captures du compte de démonstration), `public/guide/videos` (8 vidéos d'écran déjà enregistrées).

Règles : vouvoiement, pas d'emoji, aucune fonction qui n'existe pas dans le code, histoires fictives annoncées comme telles (« histoire fictive »), aucun témoignage inventé.

## 1. Les trois packs

| Pack | Prix | Ce qu'il apporte (code) |
|---|---|---|
| Starter | 50 $ / an | 1 boutique ; ventes, produits, stocks, clients, dépenses ; tableau de bord essentiel |
| Business | 120 $ / an | Starter + jusqu'à 5 boutiques + exports et rapports avancés |
| Premium | 200 $ / an | Business + boutiques illimitées + Conseiller IA |

À corriger avant publication : `PLANS` (plans.ts) annonce l'assistant IA et la préparation du financement « (à venir) », alors que la page `/advisor` et l'action `getRecommendations` / `sendChatMessage` existent déjà. Ne pas présenter le Conseiller IA comme disponible tant que ce point n'est pas tranché.

## 2. Fonctionnalités par pack

### Starter (socle, vaut aussi pour Business et Premium)

| # | Fonctionnalité | Qui | Parcours du guide | Captures disponibles | Vidéo existante |
|---|---|---|---|---|---|
| S1 | Créer son compte | Gestionnaire | `creer-son-compte` | public-signup | non |
| S2 | Ouvrir un exercice et payer l'abonnement | Gestionnaire | `exercice-et-abonnement` | tenant-annees, tenant-annees-create | exercice |
| S3 | Créer et gérer sa boutique | Gestionnaire | `points-de-vente` | tenant-stores, -create, -products, -capital, -detail | points-de-vente |
| S4 | Créer son catalogue d'articles | Gestionnaire | `articles` | tenant-products, tenant-products-create | article |
| S5 | Ajouter ses vendeurs | Gestionnaire | `agents` | tenant-agents, tenant-agents-create | agents |
| S6 | Enregistrer une vente et remettre la facture | Vendeur | `ventes` | saler-ventes, saler-ventes-create, saler-dashboard | vente |
| S7 | Déclarer et valider une dépense | Vendeur, gestionnaire | `depenses` | saler-depenses, saler-depenses-create | depense |
| S8 | Approvisionner et suivre les stocks | Vendeur, gestionnaire | `stocks` | saler-stocks, saler-stocks-create, tenant-stocks | stock |
| S9 | Clients, promotions et SMS | Gestionnaire | `clients-et-promotions` | tenant-clients, tenant-clients-promo | non |
| S10 | Trésorerie : liquidités, créances, dettes, fonds | Gestionnaire | `tresorerie` | tenant-liquidites, -creances, -dettes, -fonds | non |
| S11 | Suivre ses immobilisations | Gestionnaire | `immobilisations` | tenant-immobilisations, -create | non |
| S12 | Superviser en temps réel (tableau de bord, notifications) | Gestionnaire | `tableau-de-bord` | tenant-dashboard, tenant-notifications | supervision |
| S13 | Journal et clôture d'exercice | Gestionnaire | `comptabilite-et-cloture` | tenant-journal, tenant-cloture | non |
| S14 | Parrainage et codes promo | Gestionnaire | `parrainage-et-codes-promo` | tenant-referral | non |

### Business (en plus de Starter)

| # | Fonctionnalité | Détail dans le code | Captures / vidéo |
|---|---|---|---|
| B1 | Gérer jusqu'à 5 boutiques et les comparer | `PLAN_STORE_LIMITS.BUSINESS = 5`, droit `multiStore` | à capturer (comparaison de plusieurs boutiques) |
| B2 | Exporter le journal de l'exercice | `exportAnneeJournal` | à capturer (bouton d'export de la page Exercices) |
| B3 | Exporter les ventes par article | `exportProductSales` | à capturer |
| B4 | Dossier de financement en PDF (banque, microfinance) | `exportDossierFinancement` | tenant-journal (partiel) |

### Premium (en plus de Business)

| # | Fonctionnalité | Détail dans le code | Captures / vidéo |
|---|---|---|---|
| P1 | Boutiques illimitées | `PLAN_STORE_LIMITS.PREMIUM = null` | à capturer |
| P2 | Conseiller IA : recommandations sur vos chiffres | `getRecommendations`, page `/advisor` | à capturer |
| P3 | Conseiller IA : poser une question | `sendChatMessage` | à capturer |
| P4 | Dossier de financement enrichi par l'IA | `generateEnrichedDossier` | à capturer |

Total : 14 + 4 + 4 = **22 fonctionnalités**, soit 66 cas d'utilisation, 66 histoires et 66 publications (22 images, 22 GIF, 22 vidéos).

Les captures « à capturer » demandent d'ouvrir la plateforme avec le compte de démonstration (script `scripts/guide-capture`) : elles ne sont pas encore dans le dépôt.

## 3. Modèle d'une fiche fonctionnalité

```
Fonctionnalité : [nom]            Pack : [Starter / Business / Premium]     Qui : [rôle]
Chemin dans l'application : [Menu › …]
Prérequis : [liste]
Les étapes (le schéma) : 1. … 2. … 3. … (4 à 6 étapes, les mêmes que le guide)

Cas 1 — [situation] 
  Histoire (fictive) : [4 à 6 phrases, un prénom, un lieu de Kinshasa, un chiffre réaliste]
Cas 2 — …
Cas 3 — …

Publications
  Image : le schéma des étapes (1080 x 1350)
  GIF : les écrans réels (captures du guide), 6 à 10 images
  Vidéo : 45 à 90 secondes, voix off, étapes à l'écran
Légende commune : le problème, les étapes en une phrase chacune, le lien vers la ressource du guide.
```

## 4. Fiche pilote : lancer une promotion à -20 % (S9)

Chemin : Menu › Clients › « Nouvelle promotion ». Prérequis : des clients rattachés à des ventes. Rôle : gestionnaire.

### Les étapes (schéma)

1. Ouvrez **Clients** dans le menu : le tableau montre vos clients actifs et inactifs et leur chiffre d'affaires.
2. Cliquez sur **Nouvelle promotion**.
3. Renseignez la **désignation**, le **code**, la **réduction en %** (20) et le **nombre minimum d'articles** pour y avoir droit.
4. Enregistrez, puis ouvrez la promotion.
5. Sélectionnez les **clients éligibles** et rédigez le **SMS** avec `{{name}}`, `{{code}}` et `{{reduction}}`. Chaque SMS consomme un crédit (30 crédits pour 2 USD, en Mobile Money).
6. À la caisse, dès que le vendeur identifie un client éligible, la meilleure promotion s'applique toute seule.

### Trois cas d'utilisation et leurs histoires (fictives)

**Cas 1 : réveiller les clients qui ne reviennent plus.**
Mama Joséphine tient une boutique de produits de beauté à Matete. Elle ouvre Clients, repère ceux qui n'ont rien acheté depuis des semaines, crée « RETOUR20 » à 20 %, avec 2 articles minimum, et leur envoie un SMS à chacun par leur prénom. Quand l'un d'eux revient, sa vendeuse l'identifie à la caisse et la réduction s'applique sans calcul.

**Cas 2 : écouler un stock qui dort.**
Papa Didier a trop de cartons de lait en poudre qui approchent de leur date. Il crée une promotion de 20 % à partir de 3 articles, pour pousser les achats en quantité, et la présente à ses clients réguliers. Il suit ensuite ses ventes sur le tableau de bord.

**Cas 3 : récompenser les meilleurs clients à l'approche d'une fête.**
Grâce Mukendi vend des pagnes à Limete. Avant les fêtes, elle repère dans le tableau ses clientes au chiffre d'affaires cumulé le plus élevé, crée « FETE20 » pour ses meilleures clientes seulement et leur envoie un SMS de remerciement avec le code. Les autres clientes ne reçoivent rien : elle ne brade pas toute sa marge.

À valider avant publication : le montant minimum et la durée de la promotion (la durée n'est pas un champ de l'écran de création décrit dans le guide : ne rien promettre à ce sujet).

### Les trois publications du pilote

| Format | Contenu | Matière réelle |
|---|---|---|
| Image statique 1080 x 1350 | Titre « Lancer une promotion à -20 % en 6 étapes », les 6 étapes en schéma, le logo | gabarit `marketing/sources/gabarits/posts` |
| GIF | 3 écrans : liste des clients, formulaire « Nouvelle promotion », envoi du SMS | `tenant-clients`, `tenant-clients-promo` (et capture de l'écran d'envoi à faire) |
| Vidéo 60 s | Voix off, une étape par scène, histoire de Mama Joséphine en ouverture | enregistrement `scripts/guide-capture` à ajouter (aucune vidéo pour ce parcours aujourd'hui) |

Légende type :

```
Vous voulez lancer une promotion à -20 % ? Voici comment, étape par étape.

1. Menu, puis Clients.
2. Nouvelle promotion.
3. Désignation, code, réduction, nombre minimum d'articles.
4. Choisissez les clients éligibles et envoyez le SMS.
5. À la caisse, la réduction s'applique toute seule.

Le guide complet, avec les captures : https://elmes-teka.vercel.app/guide/clients-et-promotions
Une question ? Écrivez-nous sur WhatsApp.
```

## 5. Ordre de travail proposé

1. Valider cette liste de 22 fonctionnalités et la fiche pilote.
2. Produire le pilote en entier (image, GIF, vidéo) pour valider le rendu.
3. Produire les fiches Starter qui ont déjà des captures et des vidéos (S2 à S8, S12), puis celles qui n'en ont pas.
4. Capturer les écrans Business et Premium, puis produire B1 à B4 et P1 à P4.
5. Programmer 1 ressource par jour sur la page, dans l'ordre du parcours du guide.
