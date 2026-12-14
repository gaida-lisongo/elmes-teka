# Passage mobile (phase 9) : relecture par le code à 390 px

Méthode : relecture du code de chaque page du gestionnaire, recherche systématique des largeurs fixes, des grilles sans repli, des rangées sans retour à la ligne, des tableaux sans conteneur défilant, du texte sous 14 px et des cibles sous 44 px. Aucune capture n'a été faite (base de données injoignable). Les écrans vendeur (`commandes/[slug]`, `depenses/[slug]`, `stocks/[slug]`) et le site public n'ont pas été touchés.

## Composants partagés
- **Modal** (`src/components/ui/modal`) : le bouton « Fermer » restait en haut du contenu et disparaissait au défilement ; il est maintenant collant (visible en permanence), de 44 px dès le mobile, et la hauteur suit `dvh` (barre d'adresse du navigateur mobile). Drawer : même passage à `dvh`.
- **En-tête** : liste de notifications en `w-[400px]` qui débordait à 390 px, désormais pleine largeur de l'écran (position fixe sous 640 px), hauteur limitée, bouton de fermeture de 44 px, textes de 11 et 12 px passés à 14 px, boutons Valider/Rejeter de 44 px. Menu du compte : largeur plafonnée à l'écran, entrées de 44 px, texte de 14 px.
- **Coque** (`AdminLayoutClient`) : `min-w-0` sur la zone de contenu pour qu'un tableau large ne l'élargisse pas. Fil d'Ariane : lien de 44 px. Menu latéral : titres de groupe à 14 px.
- **Connexion** : le conteneur `h-screen` coupait le formulaire quand le clavier réduit l'écran ; hauteur minimale en `dvh` et défilement ajoutés (écran large inchangé).

## Par page
| Page | Corrigé | À voir à l'écran |
|---|---|---|
| Tableau de bord | Dépenses/Résultat du jour et Recettes/Charges/Bénéfice passent en une colonne sous 640 px (les montants CDF ne tiennent pas à trois) | Graphique « articles qui rapportent le plus », hauteur et lisibilité des libellés |
| Articles | Rangées de boutons des formulaires à étapes avec retour à la ligne | Fiches et formulaire en étapes avec clavier ouvert |
| Points de vente | Grilles de la fiche et du capital en une colonne ; rangées de boutons avec retour à la ligne ; `col-span-2` rendu conditionnel pour ne pas créer de colonne fantôme | Fiche détaillée (blocs repliables) |
| Agents | Grille de la fiche en une colonne (e-mails longs), rangées de boutons | Fiche d'un agent |
| Exercices | Page jamais reprise : textes de 12 px passés à 14 px, 8 boutons d'action de 44 px avec retour à la ligne, bouton « Nouvel exercice » pleine largeur, identifiants longs coupés, bilan en une colonne, boutons des fenêtres de 44 px | Carte d'exercice complète (beaucoup d'actions) ; formulaires internes de la fenêtre « Gérer la formule » (libellés sans `htmlFor`, hors périmètre responsive) |
| Clients et promotions | Recherche, bouton et cartes empilés ; statistiques de la carte en une colonne ; badge de statut non écrasé | Carte promotion avec nom long |
| Clients/[code] | Recherche pleine largeur sous 640 px ; journal d'envoi qui revient à la ligne ; formulaires en une colonne | Tableau (720 px) défilant dans son cadre ; cases à cocher |
| Stocks | Aucun défaut relevé (tableau déjà dans un conteneur défilant) | Tableau |
| Liquidités, Créances, Dettes, Fonds, Immobilisations | Formulaires deux colonnes passés à une colonne sous 640 px ; filtres déjà avec retour à la ligne | Tableaux de 640 à 820 px : ils défilent dans leur cadre, mais une présentation en cartes serait plus confortable (non faite : changement de structure) |
| Journal et Clôture | Formulaire du nouvel exercice en une colonne ; lignes de contrôle avec retour à la ligne | Journal : tableau de 760 px défilant ; Clôture : tableaux de montants par devise |
| Intelligence | Aucun défaut relevé (tableaux dans des conteneurs défilants, grille de la note à deux colonnes) | Graphiques |
| Conseiller IA | Page « Bientôt disponible » par défaut ; le client conservé a reçu des boutons de 44 px, des en-têtes avec retour à la ligne et une fenêtre de recharge défilante | Seulement si la page est réactivée |
| Démarrage | Déjà adapté (boutons pleine largeur, étapes empilées) | Barre de progression en 5 étapes |
| Profil | Bouton d'enregistrement de 44 px, bouton de changement de photo de 44 px avec `aria-label`, texte de 14 px | Photo de profil |

## Reste à faire ou à vérifier
- Tableaux d'Argent (Journal, Dettes, Créances, Liquidités, Fonds, Immobilisations, audience d'une promotion) : défilement horizontal interne conservé ; des cartes seraient mieux au téléphone.
- Les composants `CustomerSearch` et `ProductSearch` (utilisés par les écrans vendeur) ont encore du texte de 12 px : non touchés.
- Pages d'exemples TailAdmin (`ui-elements`, `basic-tables`, calendrier, etc.) non traitées : non liées au produit.
- Toutes les corrections reposent sur le code : à confirmer sur un téléphone ou en émulation à 390 px après déploiement.
