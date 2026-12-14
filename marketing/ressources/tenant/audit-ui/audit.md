# Audit UI/UX de l'espace gestionnaire (lecture seule)

Méthode : grille du skill `ui-ux-pro-max` (accessibilité, tactile, lisibilité, formulaires, navigation), appliquée à 31 captures bureau (1366 x 860) et 7 captures mobile (390 x 844), plus des recherches ciblées dans `src/app/(admin)` et `src/components`. Aucun code modifié.

Limites : je n'ai pas vu tous les écrans en détail (surtout Agents, Clients, Journal, formulaires remplis), pas testé le mode sombre, ni mesuré les contrastes au pixel. Les chiffres de ce document sont ceux que j'ai relevés ; ce qui est marqué « à vérifier » ne l'est pas.

Verdict : l'interface n'est pas cassée. C'est un TailAdmin propre mais générique, avec des défauts de finition (textes, devises, contrastes, mobile) qui donnent une impression de produit non terminé. Pas besoin de refonte : un lot de corrections ciblées suffit.

## A. Critique : fausse l'information ou bloque l'usage

| # | Constat | Preuve | Correction proposée |
|---|---|---|---|
| A1 | **Montants sans devise.** Les cartes Points de vente affichent « CA 2 », « Dépenses 10000 », « Résultat -9998 » (en rouge) sans unité, alors que le compte mélange USD et CDF. Un commerçant lit une perte de 9 998 là où l'on additionne des devises différentes. Le tableau de bord affiche « FC » alors que les exercices sont en USD et en CDF. | `S3-boutiques.png`, `S12-dashboard.png`, `StoresClient.tsx` (`Resultat`) | Toujours afficher le montant avec sa devise, séparer USD et CDF, ne jamais mélanger dans un résultat. |
| A2 | **Bouton Fermer des fenêtres quasi invisible.** Croix `text-gray-400` sur fond `bg-gray-100` : environ 2:1, sous le minimum de 4,5:1. Sur la capture de la promotion, on voit un rond vide. | `S9-promotion-creer.png`, `src/components/ui/modal/index.tsx` | Passer la croix en `text-gray-600` minimum. Un seul composant à changer, toutes les fenêtres en profitent. |
| A3 | **Mobile : champ de recherche écrasé.** Sur Articles à 390 px, la recherche affiche « Recl » et ne laisse presque aucune zone de saisie à côté du filtre et du bouton. | `mobile/products.png` | Empiler recherche, filtre et bouton sur deux lignes en dessous de 640 px. |
| A4 | **Mobile : cibles tactiles trop petites.** Boutons ou liens de moins de 32 px : 41 sur Articles, 11 sur Points de vente, 10 sur Exercices. Le minimum recommandé est 44 px. Les actions Modifier / Ventes / Archiver / Supprimer sont des liens de texte serrés, avec « Supprimer » juste sous « Modifier ». | `scripts/guide/audit-mobile.js` | Boutons de 44 px de haut, « Supprimer » séparé et confirmé. |

## B. Important : donne l'impression d'un produit non fini

| # | Constat | Où | Correction |
|---|---|---|---|
| B1 | **Accents manquants** dans l'interface : « Gerer », « Depenses », « Resultat », « Designation », « Telephone », « Cloture », « Selectionner ». 20 occurrences repérées dans `(admin)`, surtout `AnneesClient.tsx` (9) et `StoresClient.tsx` (5). | Exercices, Points de vente, Dépenses, Articles | Corriger les libellés (texte seul, sans risque). Ne pas toucher aux valeurs techniques (statuts, identifiants). |
| B2 | **« Home » en anglais** dans le fil d'Ariane, avec un lien vers `/` (site public, pas le tableau de bord). | `src/components/common/PageBreadCrumb.tsx` | « Accueil », lien vers `/dashboard`. |
| B3 | **Même chose, deux noms.** Menu « Articles », page « Produits et services », bouton « Nouveau produit ». Menu « Points de ventes », page « Points de vente ». | Menu, titres, boutons | Un seul mot par notion. Je recommande « Articles » (c'est le mot du guide). |
| B4 | **Libellé d'exercice « 2026 - 2026 »** dans le menu Liquidités / Créances / Dettes. | Menu latéral | Afficher « Exercice 2026 » quand début et fin sont la même année. |
| B5 | **Pas de séparateur de milliers sur les cartes Exercices** : « 1421000 CDF », « 10000 CDF », alors que les tableaux utilisent « 5 404 120 ». | `S2-exercices`, `S3-boutiques` | Formater partout avec `toLocaleString("fr-FR")`. |
| B6 | **Icônes de menu en double** : « Points de ventes » et « Clôture » ont la même icône dossier ; « Immobilisations » et « Stock » des cubes très proches. | Menu latéral | Une icône distincte par entrée, prise dans `/icons`. |
| B7 | **Boutons sans nom accessible** : 7 `aria-label` pour 138 `<button>` dans `(admin)`. Les boutons-icônes (copier le code de parrainage, etc.) n'ont pas d'intitulé pour un lecteur d'écran. | Dashboard, listes | Ajouter un `aria-label` aux boutons qui n'ont qu'une icône. |
| B8 | **Débordement horizontal de 9 px sur Journal** en mobile. | `mobile/journal.png` | Tableau dans un conteneur à défilement horizontal. |

## C. Amélioration : donne du caractère

| # | Constat | Correction |
|---|---|---|
| C1 | Aucune identité visible : la charte (Encre `#102B50`, bleu `#124A99`, vert action) n'apparaît que dans le bouton principal. | Titres en Encre, accents de la charte, état vide illustré avec les icônes de `/icons`. |
| C2 | États vides pauvres (« Aucune ligne de stock active… », dashboard à 0 FC sans consigne). | Un message qui dit quoi faire ensuite, avec un bouton (« Créer votre première boutique »). |
| C3 | Tableau de bord : 170 occurrences de `text-xs` dans `(admin)` ; sous-titres en gris clair peu contrastés. | Texte secondaire à 14 px et gris plus foncé. |
| C4 | Date du tableau de bord « Lundi 14 Décembre 2026 » : majuscule au mois, contraire au français. | « lundi 14 décembre 2026 ». |
| C5 | Les actions des cartes sont des liens ; une action principale par carte (Voir), les autres dans un menu. | Une carte = un bouton principal + un menu « Plus ». |

## D. Ce qui est déjà bien
- Formulaire de promotion : l'explication du seuil (« nombre cumulé de produits achetés par le client ») est claire.
- Clôture : l'assistant en 3 étapes avec progression est exactement le bon modèle pour les formulaires complexes.
- Tableau de bord : lisible, un chiffre par carte, alerte en haut, aucun débordement en mobile.
- Aucun débordement horizontal sauf Journal. Pas d'emoji dans les écrans vus.

## E. Cadre de la correction (si vous validez)
Contraintes `AGENTS.md` : réutiliser TailAdmin, icônes de `/icons` uniquement, pas de nouvelle dépendance, pas de renommage de routes. Le lot ci-dessous tient dans ces règles, ne touche ni la logique métier ni la base, et se vérifie avec `pnpm build` et `pnpm lint`.

| Lot | Contenu | Risque | Effort |
|---|---|---|---|
| 1. Textes | B1, B2, B3, B4, C4 | Très faible | Petit |
| 2. Devises et formats | A1, B5 | Moyen (affichage des totaux par devise) | Moyen |
| 3. Composants communs | A2, B7, B8 | Faible | Petit |
| 4. Mobile | A3, A4, C5 | Moyen | Moyen |
| 5. Identité | B6, C1, C2, C3 | Faible | Moyen |

Je recommande de faire les lots 1 et 3 tout de suite, le lot 2 avec votre accord sur la règle d'affichage des devises, puis les lots 4 et 5.
