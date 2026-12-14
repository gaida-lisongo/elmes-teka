# Catalogue WhatsApp — collection « Événements »

Une fiche par place, pour que le prospect choisisse directement dans le catalogue. Prix : 0 (afficher « Gratuit » dans la description, WhatsApp n'accepte pas toujours un prix nul : dans ce cas, laisser le prix vide).

Images (1080 × 1080) : `marketing/whatsapp/catalogue/s1-01-place-gold.jpg`, `…-argent.jpg`, `…-bronze.jpg`. Source : `catalogue/src/build.py` (photo de salle de la campagne S1-01), rendu avec `node catalogue/src/shot.js`.

---

## Fiche 1 — TEKA-Talk 19/12 · Place Gold

**Nom** : TEKA-Talk 19 déc. · Place Gold (devant)

**Description** :
```
Atelier « Quand le patron sort, la caisse maigrit ». Samedi 19 décembre, accueil 16:30, début 17:00, Barumbu.
Place Gold : premiers rangs, au plus près de la démonstration.
Gratuit, sur invitation. Pour les commerçants qui travaillent avec au moins un vendeur.
```

**Lien** : https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit/place/gold

**Code article** : S1-01-GOLD

**Image** : `catalogue/s1-01-place-gold.jpg`

---

## Fiche 2 — TEKA-Talk 19/12 · Place Argent

**Nom** : TEKA-Talk 19 déc. · Place Argent (milieu)

**Description** :
```
Atelier « Quand le patron sort, la caisse maigrit ». Samedi 19 décembre, accueil 16:30, début 17:00, Barumbu.
Place Argent : rangs du milieu.
Gratuit, sur invitation. Pour les commerçants qui travaillent avec au moins un vendeur.
```

**Lien** : https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit/place/argent

**Code article** : S1-01-ARGENT

**Image** : `catalogue/s1-01-place-argent.jpg`

---

## Fiche 3 — TEKA-Talk 19/12 · Place Bronze

**Nom** : TEKA-Talk 19 déc. · Place Bronze (fond)

**Description** :
```
Atelier « Quand le patron sort, la caisse maigrit ». Samedi 19 décembre, accueil 16:30, début 17:00, Barumbu.
Place Bronze : derniers rangs.
Gratuit, sur invitation. Pour les commerçants qui travaillent avec au moins un vendeur.
```

**Lien** : https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit/place/bronze

**Code article** : S1-01-BRONZE

**Image** : `catalogue/s1-01-place-bronze.jpg`

---

Le lien de chaque fiche **valide l'invitation** : il porte le slug de l'événement et la place. La page demande une seule chose, le numéro WhatsApp utilisé dans le formulaire (un lien de catalogue est le même pour tout le monde, il ne peut pas contenir le numéro de chaque personne). Le numéro peut aussi être ajouté au lien : `…/place/gold?tel=0812345678` valide sans saisie.

Au clic : la demande est retrouvée (événement + numéro), la place est enregistrée et la demande passe de « Demande » à « Invité ». Le QR n'est pas affiché sur cette page (n'importe qui peut taper un numéro) : l'équipe l'envoie sur WhatsApp en confirmant dans `/platform/evenements` (bouton « Confirmer » de la colonne Place).
