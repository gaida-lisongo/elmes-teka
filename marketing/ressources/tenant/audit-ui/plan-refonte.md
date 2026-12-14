# Plan de refonte UI/UX d'ELMES-TEKA

Document de travail. Aucun code n'est modifié par ce plan. Il remplace le verdict de l'audit précédent (« corrections ciblées suffisent ») : à l'échelle de toutes les pages, le problème n'est pas une liste de défauts, c'est l'absence de système (devises, navigation, tailles, vocabulaire, identité).

## 1. Méthode et limites

- **Données mesurées** : 21 pages gestionnaire en bureau clair, bureau sombre et mobile (390 px), plus 7 pages publiques (accueil, guide, événements, à propos, contact, connexion) en bureau et mobile. Mesures par script : débordements, tailles de texte, cibles tactiles, champs sans libellé, devises affichées, mots sans accent. Captures et `metrics.json` conservés dans le dossier de travail de la session.
- **Skill `ui-ux-pro-max`** : grille d'accessibilité, tactile, lisibilité, formulaires, navigation. Sa recherche « design system » renvoie un style générique (aplat bleu, vert d'action, Poppins, schéma de page produit). C'est précisément la recette à éviter : je ne l'adopte pas. Je garde de l'outil ses règles de contrôle, pas sa direction artistique.
- **Skill `unslop`** : réservé à un lancement explicite de votre part, je ne peux pas l'appeler. Les règles anti-slop de la section 4 sont les miennes. Lancez `/unslop` sur les maquettes ou les textes de chaque lot si vous voulez un second regard.
- **Non couvert** : écrans vendeur (pas de mot de passe de test ; ils utilisent les mêmes composants, à coordonner avec l'autre session), console plateforme `/platform` (accès protégé), pages `commandes`, `depenses`, `stocks/[slug]` (le gestionnaire est redirigé vers le tableau de bord : ce sont des écrans de vendeur), mobile des pages Argent et Bilan (session de capture interrompue). Aucun écran n'a été vu avec des données d'un vrai commerce : le compte de démo est petit.

## 2. Ce que les mesures montrent

| Constat | Chiffre | Lecture |
|---|---|---|
| Texte à 12 px | 692 éléments sur les pages gestionnaire (contre 1 076 à 14 px et 140 à 16 px) | Le texte secondaire est partout trop petit, y compris des libellés qui portent l'information. |
| Texte à 10-11 px | 66 éléments | Illisible sur un téléphone d'entrée de gamme en plein soleil. |
| Cibles tactiles de moins de 40 px | 44 sur 65 boutons et liens (Articles), 18 sur 39 (Immobilisations), 10 à 14 sur la plupart des écrans | Les actions de carte sont des liens de texte collés les uns aux autres. |
| Boutons sans nom accessible | 14 (Immobilisations) | Icônes seules (crayon, corbeille) sans intitulé. |
| Champs sans libellé associé | 1 à 4 par page de formulaire | Lecteur d'écran muet, clic sur le libellé sans effet. |
| Mots sans accent affichés | Journal (« Depense »), connexion (« Selectionnez », « telephone »), inscription | Corrigés en partie (lots 1 et 3, inscription, exercices), pas encore déployés. |
| Mobile | Aucun débordement horizontal mesuré (hors Journal avant correction) | Point solide à conserver. |
| Site public | 17 à 61 textes sous 13 px par page, 18 à 25 cibles de moins de 40 px, images sans texte alternatif (5 sur Événements) | Même défaut que l'application. |

## 3. Diagnostic : sept problèmes de structure

### D1. Les devises (votre exemple, et il est plus grave que l'esthétique)
État actuel, constaté sur les écrans :
- Tableau de bord : chiffres principaux en « FC », l'USD n'apparaît qu'en sous-ligne « ≈ » (`EcommerceMetrics.tsx`).
- Articles : prix en USD uniquement. Stocks : valeur totale convertie en FC (« 269 366 500 FC »).
- **Liquidités : le bandeau « Entrées 10 807 050 / Sorties 5 402 930 / Solde 5 404 120 » additionne des lignes en USD et en CDF** (2 300 USD + 7 600 000 CDF…). Le chiffre ne veut rien dire. C'est une erreur de calcul visible, pas un détail de présentation.
- Journal : deux unités en colonnes séparées, correct mais chargé.
- Conversion : un taux unique global lu dans la variable d'environnement `EXCHANGE` (`dashboard`, `stocks`, `commandes`, `depenses` pages).
- Chaque montant stocké garde sa devise d'origine (`Commande`, `Depense`, `Liquidite`, `Product.price[]`).

Proposition (votre idée, précisée) :
1. **Préférence d'affichage « USD / CDF »** placée dans l'en-tête à côté du bouton clair/sombre. Mémorisée dans un cookie (et pas seulement `localStorage`) pour que le serveur affiche déjà la bonne devise au chargement, sans clignotement.
2. **Un seul composant `Money`** qui reçoit montant, devise d'origine, et applique la préférence. Plus aucun `toLocaleString` ni « FC » écrit à la main (80 occurrences de `USD`/`CDF` à regrouper). Format unique : séparateur de milliers fr-FR, `tabular-nums`, symbole après le nombre.
3. **Règle de conversion** : si la devise d'origine est celle choisie, on affiche le montant tel quel. Sinon on affiche le montant converti précédé de « ≈ », avec le taux et sa date dans une info-bulle. Le montant d'origine reste accessible, jamais perdu.
4. **Pages comptables hors conversion** : Journal, Clôture, exports PDF et Excel gardent la devise d'origine de chaque ligne. Une pièce comptable ne se réécrit pas au taux du jour. Seuls les totaux de synthèse suivent la préférence.
5. **Plus jamais de somme de devises différentes** : les totaux sont convertis avant d'être additionnés (corrige le bandeau Liquidités).

Décision à prendre : d'où vient le taux. Aujourd'hui, une variable d'environnement unique pour toute la plateforme. Pour un taux qui bouge, il faut un taux par exercice ou par jour de saisie, modifiable par le gestionnaire. C'est du travail sur le modèle de données, à chiffrer avant la phase 1.

### D2. La navigation reflète la base de données, pas le travail du commerçant
Le menu latéral aligne 14 entrées à plat : Dashboard, Agents, Articles, Points de vente, Clients, Immobilisations, Stock, Liquidités, Créances, Fonds, Dettes, Journal, Clôture, plus des sous-menus par exercice. « Dashboard » est en anglais, « Stock » (menu) et « Stocks » (page) diffèrent, trois entrées Argent ont des sous-entrées « Exercice 2026 » qui ne servent qu'à changer l'année. Un nouveau commerçant ne sait pas où est « ce que je fais aujourd'hui ».

Proposition : 6 groupes, nommés par tâche, et un sélecteur d'exercice dans l'en-tête (comme la devise) au lieu de sous-menus.
- **Aujourd'hui** : tableau de bord, demandes à valider.
- **Catalogue** : Articles, Stocks.
- **Équipe** : Points de vente, Agents.
- **Clients** : clients et promotions, parrainage.
- **Argent** : Liquidités, Créances, Dettes, Fonds, Immobilisations (onglets d'une seule page « Argent » plutôt que cinq entrées).
- **Bilan** : Journal, Clôture, Analyses.

### D3. Des écrans parlent la langue du statisticien, pas celle du commerçant
Page Intelligence commerciale : « Régression OLS », « Jarque-Bera », « Levene-BF », « Hypothèse vérifiée », « R² », « écart-type ». Le commerçant lit « R² 17,0 % » et « Prévision 26 FC » sans savoir ce qu'il doit faire. Page Conseiller IA : boutons « Générer (5 crédits) » alors que `plans.ts` annonce la fonction « à venir ». Le principe à appliquer : chaque chiffre est suivi de ce qu'il faut en faire, les méthodes statistiques passent dans une section repliée « Détails techniques ».

### D4. Échelle typographique absente
Mélange de 10, 11, 12, 13, 14, 16, 18, 20, 24 px sans règle. Proposition : 5 niveaux seulement (12 pour les légendes non essentielles, 14 corps, 16 valeur, 20 titre de section, 28 titre de page), plancher à 14 pour tout ce qui porte une information, chiffres en `tabular-nums`.

### D5. Les actions ne se hiérarchisent pas
Dans une carte Article : « Modifier », « Ventes », « Archiver », « Supprimer » ont le même poids, sont des liens de 12 px, et « Supprimer » (irréversible) touche « Modifier ». Proposition : une action principale par carte (bouton plein de 44 px), le reste dans un menu « Plus », la suppression avec confirmation nommée (« Supprimer l'article Rame de papier A4 »).

### D6. Aucune identité entre le site public et l'application
Le site public (bleu nuit, vert action, orange d'appel à l'action, photos réelles de commerçants) et l'application (TailAdmin gris clair, cartes blanches identiques) semblent deux produits. La charte existe déjà (Encre `#102B50`, Bleu `#124A99`, Accent `#3988FF`, Vert `#22C55E`). L'application ne l'utilise que sur les boutons principaux.

### D7. Pas d'états de démarrage
Un nouveau gestionnaire arrive sur un tableau de bord à « 0 FC / 0 / 0 » sans consigne. Écrans vides : « Aucune promotion n'est encore configurée. » sans bouton. Le parcours d'accueil (6 étapes) existe pourtant (`/onboarding`) mais ne se prolonge pas dans l'application.

## 4. Règles anti-slop (à appliquer à chaque lot)

« Slop » = habillage générique qui donne l'air d'un produit sans servir l'utilisateur. Contrôles concrets :

1. **Pas de décor sans fonction** : pas de dégradés, de verre dépoli, d'ombres portées épaisses, d'arrière-plans flous, de cercles colorés autour des icônes. Une icône sert à reconnaître une action, pas à remplir une carte.
2. **Pas de grille de quatre cartes identiques par réflexe.** Chaque chiffre a une taille proportionnelle à son importance ; le chiffre du jour domine, le reste s'efface.
3. **Pas de texte générique** : aucun « Boostez », « Optimisez », « Découvrez la puissance de… » dans l'application. Des verbes simples et des mots de l'écran : « Ajouter un article », « Valider la demande ».
4. **Données réelles ou état vide utile** : aucun exemple inventé dans une page réelle (règle `AGENTS.md`). Un état vide dit quoi faire et propose le bouton.
5. **Une seule couleur d'accent par écran** (Bleu `#124A99`) ; le vert signifie « positif ou validé », le rouge « perte ou erreur », rien d'autre. L'orange d'appel à l'action reste réservé au site public.
6. **Pas de statistique ni de badge « IA » décoratif.** « Conseiller IA » n'apparaît pas tant que la fonction est « à venir ».
7. **Chaque écran se juge sur une tâche** : « lancer une promotion », « enregistrer une dépense ». S'il faut plus de trois clics ou deux écrans, on repense l'écran.
8. **Tout composant vient de TailAdmin ou de `src/icons`** (règle `AGENTS.md`) : on change les styles et les tokens, on ne recrée pas de composants de base.

## 5. Plan par chapitres

Chaque phase est livrable seule, vérifiée par `pnpm build`, `pnpm lint` sur les fichiers touchés, captures avant/après et relevé des mêmes mesures (texte < 14 px, cibles < 44 px, champs sans libellé). Aucune route ni schéma renommé sans décision.

| Phase | Contenu | Pages concernées | Risque | Effort |
|---|---|---|---|---|
| **0. Fondations** | Jetons de design (couleurs de la charte, échelle de 5 tailles, espacements, rayons), `Money` et préférence de devise, sélecteur d'exercice, contrôles d'accessibilité (libellés, `aria-label`, focus visible, contraste), composant d'état vide | Aucune page seule ; tout `(admin)` en profite | Moyen (devises) | Moyen |
| **1. Coque de l'application** | Menu à 6 groupes en français, en-tête (exercice, devise, thème, profil, notifications), fil d'Ariane, version mobile (barre basse ou tiroir) | `layout.tsx`, `AppSidebar`, `AppHeader` | Moyen (touche toutes les pages) | Moyen |
| **2. Tableau de bord « Aujourd'hui »** | Un chiffre dominant (ventes du jour), alertes d'abord, demandes à valider, supervision des boutiques, parrainage replié, état de démarrage pour un compte neuf | `dashboard` | Faible | Moyen |
| **3. Catalogue et équipe** | Articles (cartes à une action principale + menu, prix USD et CDF selon préférence), Stocks (alerte de rupture en premier), Points de vente, Agents | `products`, `stocks`, `stores`, `agents` | Faible | Moyen |
| **4. Clients et promotions** | Segments lisibles, assistant de promotion en étapes déjà bon à conserver, fiche d'audience (SMS, crédits), état vide avec bouton | `clients`, `clients/[code]` | Faible | Petit |
| **5. Argent** | Une page « Argent » à onglets (Liquidités, Créances, Dettes, Fonds, Immobilisations), totaux corrigés par `Money`, tableaux triables, ajout par assistant | `liquidites`, `creances`, `dettes`, `fonds`, `immobilisations` | Moyen (totaux, routes) | Grand |
| **6. Bilan** | Journal (devise d'origine par ligne, filtres, export), Clôture (assistant existant, vocabulaire), Dossier PDF | `comptabilite/*` | Moyen (pièces comptables) | Moyen |
| **7. Analyses et Conseiller** | Analyses en langage du commerçant (« vos 3 produits qui se vendent le mieux », « clients à relancer »), méthodes statistiques repliées ; Conseiller masqué ou étiqueté « bientôt » selon votre décision | `intelligence`, `advisor` | Faible | Moyen |
| **8. Entrée dans le produit** | Connexion, inscription en 3 étapes (déjà correct sur le fond), récupération de compte, onboarding relié au tableau de bord | `signin`, `signup`, `recover`, `onboarding` | Faible | Petit |
| **9. Passage mobile** | Reprendre chaque page à 390 px : cibles 44 px, recherche sur deux lignes, tableaux défilants ou en cartes, texte 14 px minimum | toutes | Faible | Moyen |
| **10. Site public et guide** | Aligner sur le même système (texte 14 px, cibles 44 px, textes alternatifs, accents), sans toucher aux campagnes | accueil, guide, événements, à propos, contact | Faible | Moyen |
| **11. Écrans vendeur** | À reprendre avec l'autre session : mêmes composants, mêmes règles | `commandes`, `depenses`, `stocks/[slug]` (vendeur) | À coordonner | À définir |
| **12. Console plateforme** | Dernier rang, usage interne | `/platform` | Faible | Petit |

Ordre conseillé : 0, 1, 2, 3, puis 5 et 6 (c'est là que l'argent est mal présenté), puis 4, 7, 8, 9, 10. Après chaque phase : déploiement sur un aperçu, nouvelles captures, vérification de votre côté.

## 6. Décisions dont j'ai besoin

1. **Taux de change** : garder la variable `EXCHANGE` (un taux pour toute la plateforme) ou passer à un taux par exercice modifiable par le gestionnaire. Je recommande la seconde option.
2. **Vocabulaire** : « Articles » partout (le guide l'emploie déjà), y compris le bouton « Nouveau produit » → « Nouvel article ».
3. **Conseiller IA** : le masquer jusqu'à sa disponibilité, ou l'afficher étiqueté « bientôt ». Ne pas montrer de boutons « Générer (5 crédits) » pour une fonction non livrée.
4. **Menu** : accord sur les 6 groupes proposés, notamment la page « Argent » à onglets qui fusionne cinq entrées (change des adresses d'URL : à conserver par redirections).
5. **Écrans vendeur** : confirmer que l'autre session reprendra les mêmes composants une fois la phase 0 livrée.
6. **Contenus marketing** : toutes les captures et vidéos déjà produites (3 ressources) sont à refaire après les phases 1 à 3. Je propose de reprendre la production par chapitres **après** la phase 3, comme vous l'avez demandé.

## 7. Ce que je ne ferai pas sans accord
Changer les routes ou les modèles de données, supprimer du code existant, toucher à la campagne S1-01 ou à Meta, ajouter une bibliothèque d'icônes ou de composants, déployer.
