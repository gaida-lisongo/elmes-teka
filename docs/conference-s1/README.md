# TEKA-Talk S1-01 — Préparation de la conférence

> **Lire ce fichier en premier** dans toute nouvelle session qui travaille sur la conférence.
> Il dit où on en est, ce qui reste à faire et où se trouve chaque document.
> Chaque session met à jour la check-list ci-dessous (cocher, dater, ajouter) avant de se terminer.

Dernière mise à jour : 13 décembre 2026.

## L'essentiel

| | |
|---|---|
| Titre | Quand le patron sort, la caisse maigrit |
| Format | Atelier pratique + démonstration (pas une conférence magistrale) |
| Date | Samedi 19 décembre 2026 |
| Horaires | Accueil 16:30, début 17:00, fin 18:30 |
| Lieu | Barumbu — **adresse exacte à confirmer et à saisir dans `/platform/evenements`** |
| Places | 50, sur invitation |
| Offre | Pack Starter (50 $/an), code promo `S1-01` : −20 % pour les 10 premiers (40 $) |
| Page publique | https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit |
| QR d'inscription sur place | https://elmes-teka.vercel.app/signup?code=S1-01&plan=STARTER&utm_source=teka-talk&utm_medium=qr&utm_campaign=s1-01 |
| Publicité | Campagne Meta S1-01, active depuis le 14/12 00:00, 3 × 2 $/jour, sans date de fin (voir `marketing/campagnes/s1-01/visuels/meta-ids.md`) |

## Documents

| Fichier | Contenu | Statut |
|---|---|---|
| [`speech.md`](speech.md) | Déroulé minute par minute et texte à dire | 🟡 Brouillon à répéter |
| [`presentation.md`](presentation.md) | Les 14 diapositives : texte à l'écran, visuel, renvoi au speech | 🟡 Brouillon, diapositives à produire |
| [`demonstration.md`](demonstration.md) | Matériel, comptes, données, scénario clic par clic, plan B | 🟡 Données de démo à créer |
| [`risques-demo.md`](risques-demo.md) | Dette technique qui peut saboter la démo : corrigé / à vérifier / plan B | 🟡 Répétition sur la production à faire |
| [`../../marketing/evenements/s1/fiche.md`](../../marketing/evenements/s1/fiche.md) | Fiche de l'événement (textes publiés, programme, matériel de l'atelier) | 🟢 Publiée |

## Décisions à prendre par le fondateur

- [ ] **Compte de démonstration** : créer un compte entrepreneur dédié « Alimentation Papa José » et payer un exercice Starter (50 $), ou utiliser un compte existant. Recommandé : compte dédié, payé au prix plein (ne pas consommer une des 10 places du code `S1-01`). Le paiement sert aussi de répétition du parcours FlexPay.
- [ ] **Qui tient le téléphone « vendeur »** pendant la démo (un membre de l'équipe, pas un invité : il doit connaître le scénario).
- [ ] **Connexion internet de secours** : routeur 4G ou deuxième téléphone en partage de connexion, avec un forfait d'au moins 2 Go sur un autre opérateur que le téléphone principal.
- [ ] **Vidéo de secours** de la démo (voir `demonstration.md`, plan B) : à tourner le J-2 après la répétition.

## Check-list jusqu'au jour J

### J-6 à J-4 (13 au 15 décembre)
- [x] Campagne Meta active, vidéos avec voix off (13/12).
- [x] Corrections code qui touchent la démo : messages d'erreur du vendeur traduits, pointage à l'entrée des invités déjà clients (13/12, voir `risques-demo.md`).
- [ ] Confirmer la salle et saisir l'adresse dans l'événement (`/platform/evenements`).
- [ ] Vérifier que le code promo `S1-01` existe dans `/platform/promos` : 20 %, 10 utilisations, valable jusqu'au 22/12 18:30.
- [ ] Supprimer les 6 demandes d'invitation TEST (0899000001 à 0899000006).
- [ ] Changer le mot de passe MongoDB Atlas et mettre à jour `MONGO_URI` sur Vercel.
- [ ] Relire et valider `speech.md` et `presentation.md` (ton, chiffres, lingala par une personne de langue maternelle).

### J-3 (16 décembre)
- [ ] Créer le compte de démonstration et ses données (liste exacte dans `demonstration.md`).
- [ ] Imprimer : 50 badges ou liste des invités, 6 cartes de consignes, 20 fiches de calcul « Combien disparaît chez vous ? », 3 affiches QR d'inscription (A4).
- [ ] Produire les diapositives à partir de `presentation.md`.

### J-2 (17 décembre)
- [ ] **Répétition complète sur la production**, avec les vrais appareils (voir `risques-demo.md`, section « Répétition »). Noter chaque problème dans `risques-demo.md`.
- [ ] Tourner la vidéo de secours de la démo.
- [ ] Décision publicité : garder, couper ou réallouer selon le coût par demande d'invitation.

### J-1 (18 décembre)
- [ ] Inviter (WhatsApp/SMS) toutes les demandes qualifiées, relancer les invités non confirmés.
- [ ] Charger tous les appareils, télécharger les diapositives et la vidéo de secours **en local** (pas seulement en ligne).
- [ ] Remettre le compte de démonstration à zéro pour la journée (voir `demonstration.md`, « Remise à zéro »).

### Jour J (19 décembre)
- [ ] 14:30 installation, test vidéoprojecteur, test internet, ouverture des sessions (patron sur l'ordinateur, vendeur sur le téléphone).
- [ ] 16:00 test final de la démo (une vente, puis l'annuler côté patron).
- [ ] 16:30 accueil : scanner les QR d'invitation (« Accueil : marquer présent »).
- [ ] 18:30 inscriptions accompagnées : noter chaque inscription et chaque problème de paiement.

### Après (20 au 22 décembre)
- [ ] Mettre en pause les publicités S1-01 (elles n'ont pas de date de fin).
- [ ] Bilan : présents, inscrits, payés, coût par inscrit ; à écrire dans `docs/journal.md`.
- [ ] Relancer les présents non inscrits avant la fin du code promo (22/12 18:30).

## Règles pour les sessions Claude

1. Lire ce fichier, puis le document du chantier en cours.
2. Ne pas promettre en speech ou en diapositive une fonction qui n'est pas dans la codebase (vérifier dans le code avant d'écrire).
3. Toute correction de code liée à la démo est notée dans `risques-demo.md` avec le commit.
4. En fin de session : mettre à jour la check-list ci-dessus et ajouter une entrée dans `docs/journal.md`.
