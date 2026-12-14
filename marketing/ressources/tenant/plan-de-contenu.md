# Plan de contenu : ressources gestionnaire (phase 1)

Base : inventaire `inventaire-parcours.md` et résultats de la passe 1 (29 écrans prêts). Ordre = celui de la vie d'un commerçant, de l'inscription au bilan de fin d'année. Une ressource = 3 cas d'utilisation avec histoire fictive, plus 3 publications (image 1080 x 1350, GIF, vidéo 45 à 90 s) et une légende qui renvoie vers `/guide/{slug}`.

Titres formulés comme le problème du commerçant, avec les mots de l'écran (« Articles », « Points de ventes », « Clôture »).

## Chapitres et ressources

| Ch. | Ressource (titre public) | ID | Page du guide | Ce qui existe déjà | À produire |
|---|---|---|---|---|---|
| 1 Démarrer | Créer mon compte en 3 étapes | S1, S16 | creer-son-compte | capture signup | captures onboarding ; compte non créé en test (lecture du code) |
| 1 | Ouvrir mon exercice et payer par Mobile Money | S2 | exercice-et-abonnement | 2 captures, vidéo | GIF, image ; ne pas payer |
| 1 | Mon paiement n'est pas passé : vérifier ou relancer | S2 | exercice-et-abonnement | exercice 2020 « paiement échoué » en démonstration | nouvelle ressource, écran réel disponible |
| 2 Organiser | Créer ma boutique et la rattacher à mes articles | S3 | points-de-vente | 5 captures, vidéo | GIF, image |
| 2 | Déclarer le capital de ma boutique | S3 | points-de-vente | capture | image, GIF |
| 2 | Ajouter mes articles avec prix en USD et en CDF | S4 | articles | 2 captures, vidéo | GIF, image |
| 2 | Archiver ou supprimer un article | S4 | articles | liste | à tester en passe 2 |
| 2 | Ajouter un vendeur et l'affecter à une boutique | S5 | agents | 2 captures, vidéo | GIF, image |
| 2 | Suspendre un vendeur qui part | S5 | agents | liste | à tester en passe 2 |
| 3 Suivre | Voir mes stocks et repérer les ruptures | S8 | stocks | capture, vidéo | GIF, image |
| 3 | Approuver une demande d'approvisionnement ou une dépense | S7g, S8g, S8h | depenses, stocks | cloche | sous réserve de demandes en attente |
| 3 | Lire mon tableau de bord chaque matin | S12 | tableau-de-bord | 2 captures, vidéo | GIF, image |
| 3 | Comprendre mes Analyses (prévision, clients, alertes) | B5 | à créer | écran ouvert | page du guide à créer (Business et Premium) |
| 4 Fidéliser | Lancer une promotion à -20 % | S9 | clients-et-promotions | 2 captures | **pilote** : audience à capturer en passe 2 ; cas 2 à réécrire |
| 4 | Ce que le client voit à la caisse après le SMS | S9 | clients-et-promotions | aucune | uniquement le point de vue gestionnaire |
| 4 | Parrainer un entrepreneur et payer moins | S14 | parrainage-et-codes-promo | 1 capture | GIF, image |
| 5 Finances | Noter une entrée ou une sortie d'argent (liquidités) | S10 | tresorerie | 2 captures | GIF, image |
| 5 | Suivre ce qu'on me doit et ce que je dois | S10 | tresorerie | 2 captures | passe 2 : « Recouvrée », « Remboursée » |
| 5 | Séparer mon argent personnel de celui de l'entreprise (fonds) | S10 | tresorerie | capture | image, GIF |
| 5 | Enregistrer mes immobilisations | S11 | immobilisations | 2 captures | GIF, image |
| 6 Bilan | Lire mon journal comptable | S13 | comptabilite-et-cloture | capture | GIF, image |
| 6 | Sortir mon dossier de financement PDF pour la banque | B4 | comptabilite-et-cloture | partielle | export à tester ; Business et Premium |
| 6 | Exporter le journal Excel et les ventes d'un article | B2, B3 | comptabilite-et-cloture, articles | aucune | exports à tester |
| 6 | Clôturer l'année et ouvrir la suivante | S13 | comptabilite-et-cloture | capture | clôture réelle exclue : écran et règles seulement |
| 7 Packs | Combien de boutiques selon mon pack | B1, P1 | exercice-et-abonnement | aucune | lecture seule, messages de plafond |
| 7 | Mon profil et mon mot de passe oublié | S15, S1 | creer-son-compte | signin, recover | image, GIF |

**25 ressources prévues** (7 chapitres), soit 75 cas d'utilisation, 75 histoires et 75 publications. Rythme conseillé : 1 par jour, dans l'ordre des chapitres, soit 5 semaines.

## Hors de ce plan
- Conseiller IA (P2 à P5) : en attente de votre décision sur `plans.ts`.
- S6 (vente à la caisse) et tout écran vendeur : autre session.
- Changer de formule (S2b) : non testable sur un compte Premium.

## Ordre de production
1. Pilote « Lancer une promotion à -20 % » en entier, validé par vous.
2. Chapitres 1 et 2 (captures et vidéos déjà là).
3. Chapitres 3 à 6, puis chapitre 7.
