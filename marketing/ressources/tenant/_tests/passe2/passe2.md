# Passe 2 : test réel des actions du gestionnaire

Date : 14/12/2026. Site : https://elmes-teka.vercel.app. Compte de démonstration `claude-agent-tenant@elmes-test.dev` (Premium, exercice 2026 actif et payé). Script : `scripts/guide/test-tenant-2.js` (sections : `promo`, `promo-aud`, `promo-clean`, `article`, `article-clean`, `vendeur`, `vendeur-clean`, `treso` ou `T01`..`T04`, `immo`, `immo-clean`, `exports`, `profil`). Détail brut : `passe2.json`. Captures : PNG 1366x860, une par étape, nommées `{ID}-{NN}-{étape}.png` (ordre = ordre du futur GIF).

Garde-fous respectés : aucun paiement Mobile Money (aucun clic sur Recharger, Relancer, Vérifier, Payer, Initier), aucun SMS envoyé, aucun compte gestionnaire créé, exercice 2026 non clôturé, aucune donnée existante modifiée (seul le pseudo du profil a été changé puis remis). Les fichiers téléchargés sont dans `/tmp/passe2-dl`, hors dépôt.

## Bilan

| Résultat | Parcours |
|---|---|
| Prêt (création, liste, modification, nettoyage vérifiés) | Promotion, Article, Vendeur, Immobilisation, Profil, Fonds (création seule), Export Excel du journal, Export des ventes d'un article |
| En erreur (blocage côté application) | Liquidités, Créances, Dettes (création refusée) ; Dossier PDF (génération en échec) |
| Absent | Modifier et supprimer sur Liquidités, Créances, Dettes, Fonds (aucun bouton) |

Deux blocages à faire corriger avant de publier les tutoriels correspondants : « Aucun abonnement actif pour cet exercice » sur Liquidités/Créances/Dettes, et l'erreur de module du Dossier PDF.

## 1. Promotion (S9) : TESTDOC20

| Étape | Statut | Message exact affiché | Preuve |
|---|---|---|---|
| Ouvrir `/clients`, « Nouvelle promotion » | prêt | titre « Créer une promotion » ; aide « Le seuil correspond au nombre cumulé de produits achetés par le client. » | P01-01-liste, P01-02 |
| Enregistrer sans rien saisir | prêt | « Tous les champs obligatoires doivent etre renseignes. » | P01-02-formulaire-vide-erreur |
| Créer TESTDOC20, 20 %, minimum 2 | prêt | fermeture du tiroir, pas de toast ; carte « TESTDOC20 / TEST-DOC Promotion / Active / 20% Réduction / 2 Seuil produits / 0 Crédits actifs » | P01-03, P01-04 |
| Modifier (désignation, réduction 25 %) | prêt | titre « Modifier la promotion » ; la carte affiche la nouvelle valeur après rechargement (remise ensuite à 20 %) | P01-05, P01-06 |
| Écran d'audience `/clients/TESTDOC20` | prêt | « Diffusion de la promotion : Sélectionnez les clients éligibles puis envoyez un message personnalisé. » | P01-07, P01a-01 |
| Écran d'envoi du SMS (sans envoyer) | prêt | bouton « Envoyer à 1 client(s) » après avoir coché un client, actif alors que les crédits SMS sont à 0 ; aucun clic dessus | P01a-02, P01a-03 |
| Archiver | prêt | confirmation navigateur « Archiver cette promotion ? » ; la carte disparaît de la liste | P01c-01, P01c-02 |

Remarques pour le tutoriel :
- Ordre des champs : Désignation, Code, Description, Réduction (%), Produits achetés minimum, puis (en modification seulement) un sélecteur Active / Inactive. Bouton « Enregistrer ». Le message d erreur est générique (« tous les champs obligatoires ») : le champ manquant n est pas désigné et la description n a pas été testée seule ; réduction à 0 et minimum à 1 par défaut.
- Boutons de la carte : « Voir les clients », « Modifier », et une icône corbeille sans texte (nom accessible « Archiver »).
- Audience : champ de recherche « Nom, téléphone ou matricule... », « Sélectionner les résultats (6/50 max.) », « Recharger » (paiement, non utilisé), zone « Message SMS » préremplie « Bonjour {{name}}, profitez de la promotion {{promotion}} avec le code {{code}} et une reduction de {{reduction}}%. », « Envoyer à N client(s) », « Retirer de tous les clients », « Archiver ». Bandeau : Réduction, Seuil, Audience, Associés, Crédits SMS, SMS confirmés, Échecs.
- Piège : sous chaque client s'affiche l'identifiant interne (UUID) à côté du téléphone ; à flouter sur les captures.
- Piège : le bouton d'envoi est actif sans crédits ; l'erreur éventuelle n'apparaît qu'au clic (non testé volontairement).

## 2. Article (S4) : « TEST-DOC Article »

| Étape | Statut | Message exact affiché | Preuve |
|---|---|---|---|
| « Nouveau produit », étape 1 | prêt | titre « Ajouter un produit », « Remplissez les informations du produit », « Etape 1: Informations » (Designation *, Categorie *) | A01-01, A01-03 |
| « Suivant: Tarification » champs vides | incomplet | aucune erreur, l'écran passe à l'étape 2 | A01-02-etape1-vide-suivant |
| Étape 2 « Tarification » | prêt | Montant, Devise (CDF / USD), boutons « Retour » et « Suivant: Presentation » | A01-05 |
| Étape 3 « Presentation » puis « Creer le produit » | prêt | tiroir fermé, carte « TEST-DOC Article, ACTIVE, 10 USD, Vendu: 0, Stocks: 0 » | A01-06, A01-07 |
| Créer avec montant 0 | incomplet | accepté, carte « 0 CDF » (aucune validation du prix, constaté à la 1re exécution) | A01-04-prix-zero-accepte |
| Modifier (désignation, 12 USD) | prêt | titre « Modifier le produit », bouton « Enregistrer » | A01-08, A01-09 |
| « Ventes » (export Excel) | prêt | téléchargement `ventes-CLAUDE-AGENT-TENANT-5EC1-elmes-teka.xlsx`, 7 581 octets, 1,2 s (article sans vente) | A01-10 |
| Archiver | prêt | aucune confirmation ; badge « ARCHIVED » rouge, la carte reste dans la liste « Tous » | A01-11 |
| Supprimer (nettoyage) | prêt | modale « Confirmer la suppression / Etes-vous sur de vouloir supprimer ce produit ? », boutons « Annuler » et « Supprimer » ; l'article disparaît | A01c-01, A01c-02 |

Remarques pour le tutoriel :
- Un seul prix par article dans l'interface (une ligne Montant + Devise, pas de bouton pour en ajouter). Impossible d'avoir USD et CDF sur le même article, ce que le guide suggère. Test réalisé en USD.
- Pas de champ photo ni de code dans le formulaire de création, alors que le guide parle de photo. Le code est généré (« CLAUDE-AGENT-TENANT-xxxx »).
- Libellés sans accents dans le formulaire (« Designation », « Categorie », « Presentation »). Seule la catégorie et, en pratique, la désignation sont à saisir ; le prix n'est pas contrôlé.
- Les compteurs en tête de page ne comptent pas les archivés (Actifs 10, Inactifs 0, Total 11 après archivage).

## 3. Vendeur (S5) : « TEST-DOC Vendeur »

| Étape | Statut | Message exact affiché | Preuve |
|---|---|---|---|
| « Nouvel agent » | prêt | « Creer un agent. Recherchez un utilisateur existant ou creez un nouveau compte. », bouton « Creer un nouvel utilisateur » | V01-02 |
| Enregistrer à vide | prêt | « Le pseudo doit contenir au moins 2 caracteres. », « Numero de telephone invalide. », « Adresse e-mail invalide. », « Le mot de passe doit contenir au moins 8 caracteres. », « Champs invalides. » | V01-03 |
| Mot de passe trop court | prêt | « Le mot de passe doit contenir au moins 8 caracteres. » (indication « 8 caracteres min, 1 majuscule, 1 minuscule, 1 chiffre. ») | V01-04 |
| « Creer l'agent » | prêt | tiroir fermé ; carte « TEST-DOC Vendeur / SAL-2026-AF7EC833 / +243800000099 / ACTIVE / Non affecte » | V01-05, V01-06, V01-07 |
| Modifier (pseudo) | prêt | titre « Modifier l'agent » : Pseudo, Telephone, Email (pas de mot de passe) | V01-08, V01-09 |
| « Affecter boutique » | prêt | liste « Selectionner une boutique / Agence Gombe / Boutique Agent Claude », bouton « Affecter » ; badge de la carte devient « Agence Gombe » | V01-10, V01-11 |
| « Retirer boutique » | prêt | sans confirmation ; retour à « Non affecte » | V01-12 |
| « Suspendre » puis « Activer » | prêt | statut SUSPENDED puis ACTIVE, sans confirmation | V01-13 |
| « Supprimer » (nettoyage) | prêt | modale « Confirmer la suppression / Etes-vous sur de vouloir supprimer cet agent ? Cette action est irreversible. » ; la carte disparaît | V01c-01, V01c-02 |

Remarques pour le tutoriel :
- Ordre des champs : Pseudo, Telephone (format +243...), Email, Mot de passe, tous obligatoires. Le mot de passe est choisi par le gestionnaire : le noter pour le vendeur, il n'est plus affichable ensuite.
- L'affectation n'est pas faite à la création : étape séparée via « Affecter boutique ». Le guide en parle sans nommer le bouton.
- Le bouton « Voir » ouvre « Details de l'agent ». Libellés sans accents.
- Un mot de passe aléatoire a été utilisé et jamais affiché ni enregistré.

## 4. Trésorerie (S10)

| Parcours | Statut | Message exact affiché | Preuve |
|---|---|---|---|
| Liquidités : « Ajouter » (Libellé, Type ENTRÉE/SORTIE, Devise CDF/USD, Montant, Date de l'opération, Description) | en erreur | à vide : « Champs invalides. » ; formulaire rempli : « Aucun abonnement actif pour cet exercice » (tiroir reste ouvert, rien d'enregistré) | T01-02, T01-03, T01-03b-refus-apres-enregistrer |
| Créances : « Ajouter » (Client *, Montant *, Devise *, Date d'échéance *, Description), puis « Recouvrée » | en erreur | « Champs invalides. » puis « Aucun abonnement actif pour cet exercice » ; « Recouvrée » non testable | T02-02, T02-03, T02-03b |
| Dettes : « Ajouter » (Nom du fournisseur *, Téléphone fournisseur, Désignation *, Montant *, Devise *, Date d'échéance *, Description), puis « Remboursée » | en erreur | « Champs invalides. » puis « Aucun abonnement actif pour cet exercice » ; « Remboursée » non testable | T03-02, T03-03, T03-03b |
| Fonds : « Ajouter » (Libellé *, Type APPORT/RETRAIT, Devise, Montant, Date de l'opération, Description) | prêt | à vide « Champs invalides. » ; ligne créée « TEST-DOC Apport de fonds, FND-2026-…, APPORT, 5 USD, 14/12/2026, VALIDE » | T04-02, T04-03, T04-04 |
| Modifier / supprimer sur ces 4 écrans | absent | aucune colonne d'actions, aucun bouton | T04-04 |

Cause du blocage (lue dans le code, `src/lib/utils/transaction-quota.ts`) : chaque écriture de liquidité, créance ou dette exige un abonnement ACTIF de la boutique pour l'exercice. Ces pages utilisent la première boutique active du compte (« Boutique Agent Claude », sans sélecteur de boutique) et celle-ci n'a pas d'abonnement pour 2026 (l'autre boutique, « Agence Gombe », en a, le journal y montre ses liquidités). `subscribeStore` n'est appelée par aucun écran : un gestionnaire n'a donc aucun moyen de lever le blocage depuis l'interface. À faire corriger (ou à documenter) avant tout tutoriel Liquidités, Créances, Dettes.

Remarques pour le tutoriel :
- Le guide `tresorerie` décrit « Recouvrée » et « Remboursée » : les boutons existent sur les lignes « EN_COURS » (confirmations « Marquer cette créance comme recouvrée ? » et « Marquer cette dette comme remboursée ? », lues dans le code, non déclenchées ici).
- Créances : le client est choisi dans une liste des clients existants (9 clients), pas de saisie libre. La ligne n'affiche pas la description : impossible de repérer une créance de test sans sa référence CRE-xxxx.
- Fonds : aucune modification ni suppression possible, aucune boutique choisissable.

## 5. Immobilisation (S11)

| Étape | Statut | Message exact affiché | Preuve |
|---|---|---|---|
| « Ajouter » : étape 1 / 2 « Informations générales » | prêt | Désignation *, Catégorie * (MOBILIER, MATERIEL, VEHICULE, IMMEUBLE, AUTRE), Description, « Suivant » | I01-01, I01-03 |
| « Suivant » sans désignation | prêt | « La désignation est obligatoire. » | I01-02 |
| Étape 2 / 2 « Détails financiers » | prêt | Valeur d'achat *, Durée de vie (ans) *, Date d'acquisition *, « Retour », « Enregistrer » | I01-05 |
| « Enregistrer » à l'étape 2 sans rien saisir | incomplet | le bien est créé quand même (valeur 0, durée 1 an, date du jour) | I01-04-etape2-vide-enregistre |
| Création saisie (100, 5 ans, 14/12/2026) | prêt | ligne « TEST-DOC Immobilisation / IMM-2026-xxxxxx / MATERIEL 100 5 100 14/12/2026 ACTIF » | I01-06 |
| Modifier (crayon) | prêt | titre « Modifier l'immobilisation », champ Statut en plus (ACTIF, CEDE, AMORTI) ; valeur nette recalculée | I01-07, I01-08, I01-09 |
| Supprimer (corbeille) | prêt | confirmation navigateur « Supprimer cette immobilisation ? » ; ligne disparue | I01-10 |

Remarques : les actions sont deux icônes sans texte (crayon, corbeille) dans la colonne « Actions ». L'étape 2 est préremplie, donc « obligatoire » n'est pas contrôlé : le tutoriel doit insister pour ne pas laisser 0.

## 6. Exports Business et Premium

| Export | Statut | Résultat | Preuve |
|---|---|---|---|
| Journal Excel, `/annees`, « Exporter le journal » (exercice 2026) | prêt | téléchargement `journal-exercice-2026-elmes-teka.xlsx`, 10 333 octets, 2,2 s ; feuilles Synthèse, Journal, Recettes, Depenses | E01-01, E01-02 |
| Même bouton sur l'exercice 2025 (Starter) | prêt | bouton grisé, infobulle « Disponible avec Business ou Premium » | E01-01 |
| Ventes d'un article, `/products`, « Ventes » (Laptop HP ProBook 450 G9, lecture) | prêt | `ventes-PRD-2E6B2FFA-elmes-teka.xlsx`, 7 835 octets, 1,1 s ; feuilles Synthese, Ventes | E02-01, E02-02 |
| Dossier PDF, `/comptabilite/journal`, « Dossier PDF » | en erreur | aucun téléchargement ; message rouge à côté du bouton : « Cannot find module '#standard-fonts/HelveticaBold' Require stack: - /var/task/.next/server/chunks/6544.js » | E03-01, E03-02-apres-clic-dossier |

Remarques : le téléchargement Excel est immédiat, sans écran de confirmation ni toast ; le bouton affiche « Génération... » pendant le PDF. Le PDF est inutilisable en production tant que la police Helvetica n'est pas embarquée dans le bundle serveur (bug d'empaquetage, pas d'erreur utilisateur). Le guide `comptabilite-et-cloture` promet ce dossier.

## 7. Profil (S15)

| Étape | Statut | Message exact affiché | Preuve |
|---|---|---|---|
| Ouvrir `/profile` | prêt | champs Pseudo, Email, Telephone, Matricule (lecture seule, grisé), bouton « Enregistrer », photo avec bouton « + » | F01-01 |
| Pseudo vidé puis « Enregistrer » | incomplet | « Modifications enregistrees. » (aucun refus visible ; non vérifié si la valeur vide a été conservée) | F01-02 |
| Pseudo « Claude Agent Tenant TEST-DOC » | prêt | « Modifications enregistrees. » ; l'en-tête change après rechargement | F01-03, F01-04 |
| Remise de la valeur d'origine | prêt | pseudo « Claude Agent Tenant » restauré et vérifié | F01-05 |

Remarques : email et téléphone n'ont pas été modifiés (ils servent à la connexion). Le profil n'a aucune étape dans `guide.ts`.

## 8. Écarts avec `src/content/guide.ts`

1. `articles` : « un ou plusieurs prix (montant et devise) » et le conseil « Donnez un prix en USD et un en CDF » : l'écran n'offre qu'une ligne de prix. « Ajoutez une photo » : aucun champ photo à la création. Les 3 étapes (Informations, Tarification, Presentation) et le bouton final « Creer le produit » ne sont pas décrits.
2. `clients-et-promotions` : le formulaire a aussi Description (obligatoire) ; le bouton pour ouvrir l'audience s'appelle « Voir les clients ». Les variables listées omettent `{{promotion}}`, présente dans le message par défaut. Le conseil sur les crédits renvoie à « la page de la promotion » : le bouton est « Recharger ». La capture `tenant-clients-audience` manquante peut être remplacée par `P01a-01-audience` (flouter les UUID).
3. `tresorerie` : décrit la création de liquidités, créances et dettes comme possible ; en réel elle est refusée (« Aucun abonnement actif pour cet exercice ») pour ce compte. Ne dit pas qu'on ne peut ni modifier ni supprimer ces lignes. Pour les créances, le client doit déjà exister.
4. `immobilisations` : la saisie se fait en 2 étapes (« Étape 1 / 2 », « Étape 2 / 2 ») ; modifier et supprimer (icônes) et le statut ACTIF / CEDE / AMORTI ne sont pas mentionnés.
5. `comptabilite-et-cloture` : « Dossier PDF » génère un état financier : en erreur en production. L'export Excel sur la page Exercices est conforme (« Exporter le journal »).
6. `agents` : l'affectation à la boutique est une action distincte (« Affecter boutique », puis « Retirer boutique »), pas une étape de la création. « Suspendre » devient « Activer ». Le mot de passe est saisi par le gestionnaire (8 caractères, 1 majuscule, 1 minuscule, 1 chiffre).

## 9. Données TEST-DOC restantes dans le compte

| Donnée | État |
|---|---|
| Promotion TESTDOC20 | archivée (n'apparaît plus dans la liste) |
| Article TEST-DOC | supprimé |
| Vendeur TEST-DOC | supprimé (le compte utilisateur sous-jacent n'a pas pu être vérifié) |
| Immobilisation TEST-DOC | supprimée (la première, créée à vide, aussi) |
| Profil | pseudo restauré |
| Liquidité, créance, dette | rien créé (refus de l'application) |
| Fonds : 2 apports « TEST-DOC Apport de fonds » de 5 USD (FND-2026-A800B1 et FND-2026-750282) | **restent**, non supprimables depuis l'interface ; visibles dans Fonds et dans le Journal. Le doublon vient d'une relance du script ; il est désormais protégé (la section ne recrée plus si une ligne TEST-DOC existe) |

Total fonds propres du compte augmenté de 10 USD par ces deux lignes.

## 10. Scénarios de captures pour un GIF

Chaque parcours est une suite ordonnée de PNG 1366x860 (ordre alphabétique = ordre de l'action) : Promotion `P01-01` à `P01-07`, audience `P01a-01` à `P01a-03` ; Article `A01-01` à `A01-11` ; Vendeur `V01-01` à `V01-13` ; Fonds `T04-01` à `T04-04` ; Immobilisation `I01-01` à `I01-10` ; Exports `E01`, `E02`, `E03` ; Profil `F01-01` à `F01-05`. Rejouer : `node scripts/guide/test-tenant-2.js <section>` (attention : les sections de création recréent des données TEST-DOC, puis lancer les sections `*-clean`).
