# S1 — Quand le patron sort, la caisse maigrit

Fiche à recopier dans `/platform/evenements` → « Nouvel evenement ». Source : stratégie d'acquisition, catalogue TEKA-Talk.

> **Prérequis corrigés (13/12/2026)** :
> - le vendeur ne peut plus annuler seul une vente ; il envoie une demande motivée que le patron valide ou refuse dans ses notifications. À montrer pendant la démonstration ;
> - l'accueil (`/onboarding`) demande le numéro Mobile Money et affiche le prix réel, code promo de l'inscription déduit ;
> - le quota du code promo est réservé au moment du paiement : 10 inscriptions simultanées ne dépassent pas 10 utilisations. Une place est rendue si le paiement échoue ou si l'exercice en attente est supprimé ;
> - les packs n'annoncent plus l'export Excel en Starter ni 100 crédits IA offerts en Premium.

**Avant de créer l'événement** : créer le code promo `S1-01` dans `/platform/promos` (20 % sur le premier exercice, 10 utilisations, valable jusqu'à 72 h après la conférence).

## Étape 1 — L'essentiel

| Champ | Valeur |
|---|---|
| Titre | Quand le patron sort, la caisse maigrit |
| Accroche | Ce qui se passe dans votre boutique quand vous n'êtes pas là, et comment le voir depuis votre téléphone. |
| Édition | S1-01 |
| Pack | Starter |
| Adresse web (slug) | `s1-quand-le-patron-sort` |

**Résumé**

```
Vente non notée, prix arrangé, marchandise sortie, dépense gonflée : quand vous n'êtes pas là, votre caisse maigrit sans que personne ne puisse dire pourquoi. Pendant ce TEKA-Talk, vous vivez la scène en direct, vous calculez ce que cela vous coûte sur un an, et vous voyez comment suivre chaque vente depuis votre téléphone.
```

## Étape 2 — Le contenu

**Histoire**

```
Papa José revient de trois jours de voyage. Les clients sont passés, les casiers sont vides, mais la caisse est courte. Son vendeur jure que tout est noté dans le cahier. Qui croire ? (Histoire fictive, mais vous la connaissez peut-être.)

Le problème n'est pas toujours l'honnêteté du vendeur. C'est l'absence de trace : quand vous n'êtes pas dans la boutique, vous ne voyez rien.

Ce TEKA-Talk est un atelier plus qu'une conférence. Avec « La caisse fantôme », trois volontaires rejouent une journée de boutique pendant que la salle observe ce que le patron ne peut pas voir. Ensuite, chacun calcule ce qui disparaît chaque semaine dans son propre commerce.

Pour finir, nous rejouons la même scène avec ELMES-TEKA : chaque vente apparaît sur le téléphone du patron au moment où elle est faite, et chaque dépense du vendeur attend son accord.

Entrée gratuite, sur invitation. Les places sont limitées pour garder des échanges utiles.
```

**Ce que vous allez apprendre** (une idée par ligne)

```
Les 4 fuites qui vident la caisse quand le patron sort
Ce que ces fuites vous coûtent vraiment sur une année
Voir chaque vente sur votre téléphone, au moment où elle est faite
Valider ou refuser les dépenses de votre vendeur à distance
Démarrer avec le pack Starter, sur place, avec l'équipe ELMES
```

**Programme** (format `heure | activité`, pour un début à 10:00)

```
09:30 | Accueil des invités
10:00 | Papa José et la caisse courte
10:05 | Les 4 fuites de la caisse
10:12 | Atelier : la caisse fantôme
10:30 | Combien disparaît chez vous ? Calcul en binômes
10:55 | Et si votre téléphone vous montrait chaque vente ?
11:15 | Démonstration ELMES-TEKA en direct
11:30 | Inscriptions accompagnées et questions
```

**Pour qui** (une ligne par critère)

```
Vous avez une boutique, un dépôt, une alimentation ou un bar
Vous travaillez avec au moins un vendeur
Vous vous absentez de la boutique pendant la journée
Venez avec votre téléphone chargé et votre compte Mobile Money
```

## Étape 3 — Date, lieu et places

| Champ | Valeur |
|---|---|
| Date | **samedi 19 décembre 2026** (publié) |
| Heure | 16:30 (accueil), début 17:00 |
| Durée | 90 minutes affichées ; programme publié de 16:30 à 18:30 |
| Commune | **Barumbu** (public cible : Barumbu, Kinshasa, Lingwala, Gombe, Kasa-Vubu, Grand Marché) |
| Lieu et adresse | à remplir une fois la salle réservée (acompte remboursable jusqu'à J-7) |
| Places | 50 |
| Code promo | `S1-01` |
| Couverture | `marketing/evenements/s1/couverture-s1-quand-le-patron-sort.jpg` |

**Calendrier** : publicité du 14 au 18 décembre, 3 $ par jour, sur 4 km autour de la salle ; décision le 17 décembre. Détail : [`marketing/campagnes/s1-01/campagne.md`](../../campagnes/s1-01/campagne.md).

_Les horaires du programme ci-dessus (début 10:00) ont été publiés décalés : accueil 16:30, début 17:00._

## Démonstration à préparer

La caisse fantôme rejouée avec ELMES-TEKA : vente en direct sur le tableau de bord, dépense du vendeur en attente d'approbation, refus par le patron. Puis pack Starter, code promo de l'édition, QR code d'inscription.

Matériel de l'atelier : une table « boutique », 10 articles factices étiquetés, des billets marqués « Billet de jeu », un cahier de ventes, 6 cartes de consignes secrètes pour le vendeur.
