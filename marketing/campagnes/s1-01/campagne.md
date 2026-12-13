# Campagne Meta — S1-01 « Quand le patron sort, la caisse maigrit »

Fiche de réglage du Gestionnaire de publicités et de suivi. Assets : [`assets/`](assets/). Fiche de la conférence : [`../../evenements/s1/fiche.md`](../../evenements/s1/fiche.md).

> **À vérifier avant de lancer** : la page publique affiche **dimanche 20 décembre 2026, 16:30**. Les conférences sont prévues le samedi : si c'est le samedi 19, corriger la date dans `/platform/evenements` avant de produire les visuels, qui portent la date. (Même remarque pour B1, affiché vendredi 18 décembre.)

## 1. L'essentiel

| | |
|---|---|
| Conférence | S1-01, pack Starter, entrée gratuite, 50 places |
| Date et lieu | dimanche 20 décembre 2026 (à confirmer), 16:30, Barumbu, adresse envoyée aux invités |
| Page d'atterrissage | https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit |
| Objectif | Demandes d'invitation qualifiées, confirmées sur WhatsApp |
| Budget | 3 $ par jour : 3 ensembles de publicités à 1 $ par jour, un par angle |
| Diffusion | dès validation par Meta (lancer le 14 décembre au plus tard) jusqu'à la veille, 23:59 |
| Total prévu | environ 18 $ (6 jours) |

**Cible de résultat** : 50 places et 40 à 60 % d'absents (hypothèse de la stratégie), soit **80 à 100 demandes** pour remplir la salle. La pub seule n'y suffira probablement pas en 6 jours : la compléter par l'invitation WhatsApp, les dépliants au Grand Marché et les prescripteurs (grossistes, distributeurs de boissons).

## 2. Ce qu'on teste

Trois angles, même audience, même budget, même page. Une seule variable change : le message.

| Ensemble | Angle | Ressort | `utm_content` | Fiche |
|---|---|---|---|---|
| A | La paix avec le vendeur | Relation, confiance, famille | `paix` | [01-paix-avec-le-vendeur.md](assets/01-paix-avec-le-vendeur.md) |
| B | La liberté du patron | Transformation, liberté de sortir | `liberte` | [02-liberte-du-patron.md](assets/02-liberte-du-patron.md) |
| C | La perte chiffrée | Argent, calcul | `perte` | [03-perte-chiffree.md](assets/03-perte-chiffree.md) |

Hypothèse à vérifier : à Kinshasa, le vendeur est souvent un membre de la famille ou un proche. L'angle « paix » (pas d'accusation, une trace qui protège tout le monde) devrait mieux convertir que l'angle « perte », plus froid. Le test dira si c'est vrai.

## 3. Réglages dans le Gestionnaire de publicités

### Campagne

| Réglage | Valeur |
|---|---|
| Nom | `S1-01 · Prospects · Barumbu` |
| Objectif | **Prospects** |
| Budget de campagne Advantage+ | **Désactivé** (le budget reste par ensemble, sinon Meta met tout sur un seul angle dès le premier jour) |
| Test A/B | Non (trop peu de budget pour un résultat significatif ; on compare les coûts) |
| Catégorie spéciale | Aucune |

### Ensembles de publicités (identiques sauf le nom)

| Réglage | Valeur |
|---|---|
| Noms | `S1-01 · A · Paix`, `S1-01 · B · Liberté`, `S1-01 · C · Perte` |
| Emplacement de la conversion | **Site web** |
| Objectif de performance | Maximiser le nombre de conversions |
| Pixel et événement | Pixel ELMES-TEKA (`1477342277800064`), événement **Prospect (Lead)** |
| Budget | **1 $ par jour**, de la validation jusqu'à la veille 23:59 |
| Lieu | Épingle sur la salle à Barumbu, **rayon de 4 km** (Barumbu, Kinshasa, Lingwala, Gombe, Kasa-Vubu, Grand Marché) |
| Type de lieu | « Personnes qui vivent ou se sont récemment trouvées dans ce lieu » : les commerçants du Grand Marché n'habitent pas forcément Barumbu |
| Âge | 25 à 60 ans |
| Genre | Tous |
| Audience | Advantage+ avec suggestions : *Propriétaires de petites entreprises*, *Entrepreneuriat*, *Commerce de détail*, *Petites et moyennes entreprises* |
| Emplacements | Manuels : Facebook (fil, stories, reels), Instagram (fil, stories, reels). **Exclure Audience Network** (clics accidentels, faux prospects) |

### Publicités

| Réglage | Valeur |
|---|---|
| Format | Image unique ; image 4:5 pour les fils, image 9:16 pour stories et reels (personnaliser par emplacement) |
| Page | ELMES-TEKA |
| Texte, titre, description | voir la fiche de l'asset |
| Appel à l'action | **S'inscrire** |
| URL | voir ci-dessous |

**URL par asset** (copier exactement) :

```
https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit?utm_source=facebook&utm_medium=paid&utm_campaign=s1-01&utm_content=paix
https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit?utm_source=facebook&utm_medium=paid&utm_campaign=s1-01&utm_content=liberte
https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit?utm_source=facebook&utm_medium=paid&utm_campaign=s1-01&utm_content=perte
```

Chaque demande enregistre ces paramètres : dans `/platform/evenements`, la colonne campagne indique quel angle a amené la personne.

### Règles de Meta à respecter

- Ne pas affirmer une caractéristique personnelle du lecteur (« Vous perdez de l'argent », « Votre vendeur vous vole ») : Meta refuse ces formulations. Parler de la situation (« Quand le patron sort… ») ou poser une question ouverte.
- Pas de faux témoignage : Papa José est un personnage fictif, présenté comme tel.
- Peu de texte sur l'image : le titre et la date suffisent, le reste va dans le texte de la publicité.

## 4. Suivi quotidien

| Indicateur | Où | Repère |
|---|---|---|
| CPM, CTR sur le lien | Gestionnaire de publicités | CTR sous 0,8 % après 2 jours : l'accroche n'arrête pas le défilement |
| Coût par prospect (Lead) | Gestionnaire de publicités | à mesurer : aucune référence fiable pour Kinshasa |
| Demandes par angle | `/platform/evenements` → S1, colonne campagne | |
| Demandes qualifiées | idem : boutique + au moins 1 vendeur | c'est le vrai résultat |
| Confirmées sur WhatsApp | suivi manuel | |

**Indicateur de décision : coût par demande qualifiée et confirmée**, pas le coût par clic.

## 5. Calendrier et décisions

| Jour | Action |
|---|---|
| 13–14 déc. | Produire les 3 visuels, créer la campagne, soumettre à Meta |
| J+0 (validation) | Lancement des 3 ensembles à 1 $ par jour. **Ne rien modifier pendant 48 h** : chaque modification relance l'apprentissage |
| J+2 (16 déc. au soir) | Premier bilan. Un angle qui a dépensé au moins 2 $ sans aucune demande, ou dont le coût par demande qualifiée est plus du double du meilleur, est **mis en pause**. Son 1 $ passe sur le meilleur angle |
| 17 déc. | Point de décision : moins d'environ 25 demandes qualifiées → renforcer WhatsApp, dépliants et prescripteurs ; envisager de réduire la salle |
| Veille, 18:00 | Rappel WhatsApp à tous les inscrits : adresse exacte, repère, message vocal en lingala |
| Jour J, matin | Second rappel. Arrêt de la pub |
| J+1 à J+3 | Relance des participants qui n'ont pas payé. Bilan : coût par demande, par présent, par pack vendu, par angle |

Le bilan sert à B1 et P1 : l'angle gagnant est réutilisé, adapté au thème de la conférence.

## 6. Limites connues

- À 1 $ par jour, Meta ne sortira pas de sa phase d'apprentissage (environ 50 conversions par semaine). Le test compare des coûts ; il ne prouve rien statistiquement.
- Un ensemble à 1 $ par jour peut ne presque rien dépenser certains jours ; c'est normal.
- La page reçoit le pixel et l'API Conversions : un Lead est compté une seule fois (déduplication vérifiée le 13/12/2026).
