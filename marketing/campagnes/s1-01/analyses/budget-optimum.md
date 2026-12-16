# Budget optimum d'une campagne TEKA-Talk (objectif Prospects)

Calcul du 16/12/2026, à partir des chiffres réels de S1-01 (13 au 16/12) et des hypothèses du fondateur. À revoir après le 19/12 avec le vrai taux de présence et le vrai taux de vente.

## Données

| Donnée | Valeur | Source |
|---|---|---|
| Valeur d'un client Starter | 50 $ (première année) | `src/lib/payments/plans.ts` |
| Objectif | 5 Starter minimum, 10 au mieux | fondateur |
| Taux de vente | 10 % des présents | hypothèse du fondateur |
| Taux de présence | 50 % des inscrits | hypothèse (événement gratuit à Kinshasa) : MANQUANT tant que le 19/12 n'a pas eu lieu |
| CPM observé | 1,25 $ (15,32 $ pour 12 212 impressions) | Meta, S1-01 |
| CPL observé | 0,44 $ (35 demandes) ; 0,27 $ sur la statique Perte | Meta + base |
| Capacité de la zone Session 1 (6 points) | environ 3 à 4 $ par jour dépensés au maximum | Meta, 15/12 : 3,15 $ dépensés sur 5 $ |
| Places par séance | 50 | fondateur |
| Coût de la salle et de la logistique | MANQUANT | à fournir |

## Coût d'acquisition et CPL maximum

- Inscrit → client = présence 50 % x vente 10 % = **5 %** (1 client pour 20 inscrits).
- **Coût d'acquisition maximum : 50 $** (on rembourse la première année). Cible saine : **25 $**, pour garder de quoi payer la salle et la logistique.
- **CPL maximum = coût d'acquisition x 5 %** : 2,50 $ (seuil de rentabilité), **1,25 $ (cible)**.
- Le CPL actuel (0,44 $) est trois fois sous la cible : la publicité n'est pas le facteur limitant. Les limites sont la taille de la zone et le nombre de places.

## Volume nécessaire

| Objectif | Présents (10 %) | Inscrits (50 % présents) | Séances de 50 places |
|---|---|---|---|
| 5 Starter | 50 | 100 | 1 (pleine) |
| 10 Starter | 100 | 200 | 2 |

Une séance de 50 places ne peut produire que 5 Starter environ avec ces taux. Pour 10, il faut deux séances, ou un meilleur taux de vente.

## Apprentissage du pixel

Meta sort un ensemble de la phase d'apprentissage vers 50 conversions par semaine, soit environ 7 demandes par jour **par ensemble**. À 0,45 - 0,65 $ par demande : **3 à 4,50 $ par jour par ensemble**. Deux ensembles à 2 $ ne sortent jamais d'apprentissage ; mieux vaut un seul ensemble bien doté par zone.

## Trois simulations (pour une séance, campagne lancée à J-14)

| | A. Serré | B. Équilibré (recommandé) | C. Optimal (10 Starter) |
|---|---|---|---|
| Ensembles | 1 (Perte, statique + GIF) | 1 (Perte, tous formats) | 2 (un par zone de séance) |
| Zone | 6 communes de la séance | séance + communes voisines | 2 zones de séance (2 x 50 places) |
| Budget par jour | 3 $ | 5 $ | 2 x 4 $ = 8 $ |
| CPL attendu | 0,45 $ | 0,55 $ | 0,65 $ |
| Demandes par jour | environ 6-7 | environ 9 | environ 12 |
| Durée | 14 jours | 12 jours | 14 jours |
| Budget total | 42 $ | 60 $ | 112 $ |
| Inscrits attendus | environ 90 | environ 110 | environ 170 |
| Présents (50 %) | environ 45 | environ 50 (salle pleine) | environ 85 |
| Starter (10 %) | environ 4-5 | environ 5 | environ 8-9 |
| Coût d'acquisition | environ 9 $ | environ 12 $ | environ 13 $ |
| Pixel | en limite (45 demandes par semaine) | sort de l'apprentissage | sort de l'apprentissage dans chaque zone |

Les trois restent très loin du coût d'acquisition maximum (50 $). Le CPL monte avec le budget parce que la zone est petite : au-delà de 4 à 5 $ par jour sur une seule zone de séance, Meta répète la publicité aux mêmes personnes.

## Pour S1-01 (il reste 3 jours)

À 5 $ par jour jusqu'au 19/12 : environ 15 $ et 25 à 30 demandes de plus, dont environ un tiers en Session 1. La Session 1 finirait vers 20 à 25 inscrits, loin de 60. Les inscrits des autres sessions (23 aujourd'hui) peuvent être invités à la séance du 19/12 s'ils acceptent de se déplacer, ou gardés pour leur séance : décision du fondateur.

## Ce qui manque pour affiner

- Le taux de présence réel du 19/12 (compter les QR scannés).
- Le taux de vente réel sur place.
- Le coût de la salle et de la logistique, à ajouter au coût d'acquisition.
- Le taux de renouvellement (si les clients renouvellent, la valeur passe à 100 $ ou plus et le coût d'acquisition acceptable double).

## Simulation « ville entière à 10 $ par jour » (16/12)

Données ajoutées par le fondateur : salle de 31 à 60 places à 30 $/h (budget 100 $ par séance) ou, à défaut, salle de 21 à 30 places à 20 $/h pour deux séances le même jour (40 $, 60 places). Présence = QR scanné.

Méthode : simulation Monte-Carlo (200 000 tirages, `.claude/skills/elmes-data/scripts/simulation_ville.py`). CPL ville entière tiré autour de 0,58 $ (Perte en ville entière : 0,46 $, majoré de 25 % pour un budget doublé) ; répartition des inscrits entre les 4 sessions tirée d'après les 34 inscrits réels (32 / 18 / 32 / 18 %) ; présence autour de 50 % ; vente autour de 10 % ; 50 présents au plus par séance ; 4 séances (une par session). Fourchettes : 10e - 90e centile.

| Durée | Budget pub | Inscrits | Inscrits Session 1 | Clients (4 séances) | P(au moins 10 clients) | Coût total (salles 100 $ / 40 $) | Coût par client médian (100 $ / 40 $) |
|---|---|---|---|---|---|---|---|
| 7 jours | 70 $ | 83 - 122 - 177 | 23 - 38 - 60 | 2 - 6 - 12 | 19 % | 470 $ / 230 $ | 78 $ / 38 $ |
| 10 jours | 100 $ | 119 - 174 - 251 | 32 - 54 - 86 | 3 - 8 - 16 | 38 % | 500 $ / 260 $ | 62 $ / 32 $ |
| 14 jours | 140 $ | 168 - 244 - 351 | 46 - 75 - 120 | 4 - 11 - 21 | 58 % | 540 $ / 300 $ | 49 $ / 27 $ |

Lecture : à 10 $ par jour sur toute la ville, la publicité remplit les 4 séances à la fois. Le poste de coût principal devient la salle, pas la publicité. Avec des salles à 100 $, le coût par client dépasse 50 $ sous 14 jours ; avec la formule 2 x 30 places (40 $), il reste sous 40 $ dès 7 jours et vers 27 $ à 14 jours.
