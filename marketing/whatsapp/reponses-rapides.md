# Réponses rapides WhatsApp Business — TEKA-Talk

> À créer dans l'application : **Outils > Réponses rapides > Ajouter**. Raccourci = le mot après « / » (sans le « / »).
> Dans une discussion, taper « / » affiche la liste : choisir la réponse, compléter ce qui est entre crochets, envoyer.
> Les réponses rapides n'ont pas de variables : remplacer [prénom] à la main avant d'envoyer (ou l'effacer).
> Les liens de place sans numéro (`…/place/gold`) demandent le numéro sur la page : ils marchent pour tout le monde.
> À chaque nouvel événement : mettre à jour le titre, la date et le slug dans les réponses marquées (événement).

## Parcours normal

### /choix-place
Message d'accueil manuel, si l'agent n'a pas répondu.

```
Bonjour [prénom], merci pour votre demande et bienvenue au TEKA-Talk !
Pour générer votre invitation :
1. Choisissez votre type d'invitation. Toutes sont gratuites, seule la place dans la salle change :
- Gold : premiers rangs, au plus près de la démonstration
- Argent : rangs du milieu, vue sur toute la scène
- Bronze : derniers rangs, entrée et sortie faciles
2. Je vous envoie votre lien.
3. Vous ouvrez le lien : votre place est générée tout de suite.
Quelle invitation choisissez-vous : Gold, Argent ou Bronze ?
```

### /gold (événement)

```
Excellent choix ! Voici votre lien pour la place Gold :
https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit/place/gold
Ouvrez-le et indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite. Ensuite appuyez sur « Retourner sur WhatsApp ».
```

### /argent (événement)

```
Très bon choix ! Voici votre lien pour la place Argent :
https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit/place/argent
Ouvrez-le et indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite. Ensuite appuyez sur « Retourner sur WhatsApp ».
```

### /bronze (événement)

```
Bon choix ! Voici votre lien pour la place Bronze :
https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit/place/bronze
Ouvrez-le et indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite. Ensuite appuyez sur « Retourner sur WhatsApp ».
```

### /merci (événement)
Quand la personne revient avec « J'ai valide ma place … ».

```
Félicitations [prénom] ! Votre place est bien générée. Vous allez passer un très bon moment avec nous le samedi 19 décembre : un atelier concret, entre commerçants, pour voir clair dans votre caisse.
L'équipe ELMES vous envoie ici votre invitation personnelle avec le QR code d'entrée. À très bientôt !
```

Ensuite : `/platform/evenements` > l'événement > colonne Place > **Confirmer** (le message avec le QR s'ouvre dans WhatsApp).

## Relance

### /relance (événement)
Pour les personnes qui ont demandé leur invitation avant le parcours avec les places (les 9 premières demandes), ou qui ne sont pas allées au bout.

```
Bonjour [prénom], merci pour votre demande d'invitation au TEKA-Talk « Quand le patron sort, la caisse maigrit », samedi 19 décembre à Barumbu.
Dernière étape pour générer votre invitation : choisissez votre place (toutes gratuites) et ouvrez le lien.
- Gold, premiers rangs : https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit/place/gold
- Argent, milieu de la salle : https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit/place/argent
- Bronze, fond de la salle : https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit/place/bronze
Indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite, puis revenez ici. Les places sont limitées.
```

### /relance2 (événement)
Deuxième et dernière relance, 48 h après /relance sans réponse.

```
Bonjour [prénom], il reste quelques places pour le TEKA-Talk de samedi 19 décembre. Souhaitez-vous toujours venir ? Si oui, répondez Gold, Argent ou Bronze et je vous envoie votre lien. Sinon, pas de souci : votre place sera proposée à un autre commerçant.
```

### /rappel (événement)
La veille de l'atelier, aux invités confirmés.

```
Bonjour [prénom], rendez-vous demain samedi 19 décembre au TEKA-Talk : accueil à 16:30, début à 17:00. L'adresse et votre QR code sont sur votre invitation personnelle (le lien reçu ici). Pensez à venir avec votre téléphone chargé. À demain !
```

## Cas fréquents

### /numero

```
Le lien demande le numéro WhatsApp mis dans le formulaire de votre demande (10 chiffres, par exemple 0812345678). Si le message « Aucune demande avec ce numéro » s'affiche, envoyez-moi votre nom complet : je vérifie.
```

### /formulaire (événement)
Pour une personne qui écrit sans avoir rempli le formulaire.

```
Bonjour, merci pour votre intérêt ! Le TEKA-Talk est un atelier gratuit, sur invitation, pour les commerçants qui travaillent avec au moins un vendeur. Pour réserver, remplissez ce formulaire (1 minute) :
https://elmes-teka.vercel.app/evenements/quand-le-patron-sort-la-caisse-maigrit?utm_source=whatsapp
À la fin, appuyez sur « Confirmer sur WhatsApp » et je vous guide pour générer votre invitation.
```

### /adresse

```
L'adresse exacte est sur votre invitation personnelle, avec votre QR code d'entrée. Vous la recevez ici dès que votre place est confirmée.
```

### /absence

```
Merci de nous avoir prévenus. Votre place sera proposée à un autre commerçant. Nous vous tiendrons informé des prochains TEKA-Talk.
```

### /complet (événement)

```
Merci pour votre intérêt ! Toutes les places de ce TEKA-Talk sont prises. Nous vous gardons en priorité pour le prochain atelier et vous écrivons dès l'ouverture des inscriptions.
```

## Variantes par événement

Même texte que les réponses marquées (événement) ci-dessus, avec le titre, la date et le slug de chaque TEKA-Talk. Suffixe du raccourci : `-b1` (Trois boutiques, zéro taxi), `-p1` (Le conseiller qui ne dort jamais).

### Trois boutiques, zéro taxi (B1-01, samedi 26 décembre, Lingwala)

#### /gold-b1

```
Excellent choix ! Voici votre lien pour la place Gold :
https://elmes-teka.vercel.app/evenements/b1-trois-boutiques-zero-taxi/place/gold
Ouvrez-le et indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite. Ensuite appuyez sur « Retourner sur WhatsApp ».
```

#### /argent-b1

```
Très bon choix ! Voici votre lien pour la place Argent :
https://elmes-teka.vercel.app/evenements/b1-trois-boutiques-zero-taxi/place/argent
Ouvrez-le et indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite. Ensuite appuyez sur « Retourner sur WhatsApp ».
```

#### /bronze-b1

```
Bon choix ! Voici votre lien pour la place Bronze :
https://elmes-teka.vercel.app/evenements/b1-trois-boutiques-zero-taxi/place/bronze
Ouvrez-le et indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite. Ensuite appuyez sur « Retourner sur WhatsApp ».
```

#### /merci-b1

```
Félicitations [prénom] ! Votre place est bien générée. Vous allez passer un très bon moment avec nous le samedi 26 décembre : un atelier concret, entre commerçants, pour suivre toutes vos boutiques depuis votre téléphone.
L'équipe ELMES vous envoie ici votre invitation personnelle avec le QR code d'entrée. À très bientôt !
```

#### /relance-b1

```
Bonjour [prénom], merci pour votre demande d'invitation au TEKA-Talk « Trois boutiques, zéro taxi », samedi 26 décembre à Lingwala.
Dernière étape pour générer votre invitation : choisissez votre place (toutes gratuites) et ouvrez le lien.
- Gold, premiers rangs : https://elmes-teka.vercel.app/evenements/b1-trois-boutiques-zero-taxi/place/gold
- Argent, milieu de la salle : https://elmes-teka.vercel.app/evenements/b1-trois-boutiques-zero-taxi/place/argent
- Bronze, fond de la salle : https://elmes-teka.vercel.app/evenements/b1-trois-boutiques-zero-taxi/place/bronze
Indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite, puis revenez ici. Les places sont limitées.
```

#### /relance2-b1

```
Bonjour [prénom], il reste quelques places pour le TEKA-Talk du samedi 26 décembre. Souhaitez-vous toujours venir ? Si oui, répondez Gold, Argent ou Bronze et je vous envoie votre lien. Sinon, pas de souci : votre place sera proposée à un autre commerçant.
```

#### /formulaire-b1

```
Bonjour, merci pour votre intérêt ! Le TEKA-Talk est un atelier gratuit, sur invitation. Il est pour les commerçants qui ont au moins deux points de vente. Pour réserver, remplissez ce formulaire (1 minute) :
https://elmes-teka.vercel.app/evenements/b1-trois-boutiques-zero-taxi?utm_source=whatsapp
À la fin, appuyez sur « Confirmer sur WhatsApp » et je vous guide pour générer votre invitation.
```

#### /rappel-b1

```
Bonjour [prénom], rendez-vous demain samedi 26 décembre au TEKA-Talk : accueil à 16:30, début à 17:00. L'adresse et votre QR code sont sur votre invitation personnelle (le lien reçu ici). Pensez à venir avec votre téléphone chargé. À demain !
```

### Le conseiller qui ne dort jamais (P1-01, jeudi 31 décembre, Bandalungwa)

#### /gold-p1

```
Excellent choix ! Voici votre lien pour la place Gold :
https://elmes-teka.vercel.app/evenements/le-conseiller-qui-ne-dort-jamais/place/gold
Ouvrez-le et indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite. Ensuite appuyez sur « Retourner sur WhatsApp ».
```

#### /argent-p1

```
Très bon choix ! Voici votre lien pour la place Argent :
https://elmes-teka.vercel.app/evenements/le-conseiller-qui-ne-dort-jamais/place/argent
Ouvrez-le et indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite. Ensuite appuyez sur « Retourner sur WhatsApp ».
```

#### /bronze-p1

```
Bon choix ! Voici votre lien pour la place Bronze :
https://elmes-teka.vercel.app/evenements/le-conseiller-qui-ne-dort-jamais/place/bronze
Ouvrez-le et indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite. Ensuite appuyez sur « Retourner sur WhatsApp ».
```

#### /merci-p1

```
Félicitations [prénom] ! Votre place est bien générée. Vous allez passer un très bon moment avec nous le jeudi 31 décembre : un atelier concret, entre patrons, pour poser enfin vos vraies questions à vos chiffres.
L'équipe ELMES vous envoie ici votre invitation personnelle avec le QR code d'entrée. À très bientôt !
```

#### /relance-p1

```
Bonjour [prénom], merci pour votre demande d'invitation au TEKA-Talk « Le conseiller qui ne dort jamais », jeudi 31 décembre à Bandalungwa.
Dernière étape pour générer votre invitation : choisissez votre place (toutes gratuites) et ouvrez le lien.
- Gold, premiers rangs : https://elmes-teka.vercel.app/evenements/le-conseiller-qui-ne-dort-jamais/place/gold
- Argent, milieu de la salle : https://elmes-teka.vercel.app/evenements/le-conseiller-qui-ne-dort-jamais/place/argent
- Bronze, fond de la salle : https://elmes-teka.vercel.app/evenements/le-conseiller-qui-ne-dort-jamais/place/bronze
Indiquez le numéro WhatsApp de votre demande : votre place est générée tout de suite, puis revenez ici. Les places sont limitées.
```

#### /relance2-p1

```
Bonjour [prénom], il reste quelques places pour le TEKA-Talk du jeudi 31 décembre. Souhaitez-vous toujours venir ? Si oui, répondez Gold, Argent ou Bronze et je vous envoie votre lien. Sinon, pas de souci : votre place sera proposée à un autre commerçant.
```

#### /formulaire-p1

```
Bonjour, merci pour votre intérêt ! Le TEKA-Talk est un atelier gratuit, sur invitation. Il est pour les patrons de PME qui ont déjà plusieurs mois de chiffres. Pour réserver, remplissez ce formulaire (1 minute) :
https://elmes-teka.vercel.app/evenements/le-conseiller-qui-ne-dort-jamais?utm_source=whatsapp
À la fin, appuyez sur « Confirmer sur WhatsApp » et je vous guide pour générer votre invitation.
```

#### /rappel-p1

```
Bonjour [prénom], rendez-vous demain jeudi 31 décembre au TEKA-Talk : accueil à 16:30, début à 17:00. L'adresse et votre QR code sont sur votre invitation personnelle (le lien reçu ici). Pensez à venir avec votre téléphone chargé. À demain !
```

## Relancer les 9 premières demandes

1. Ouvrir `/platform/evenements` > l'événement. Les personnes à relancer sont celles dont la colonne **Place** est vide (ignorer les demandes TEST 0899000001 à 0899000006).
2. Ouvrir la discussion de chacune dans WhatsApp Business en cherchant son numéro (affiché dans la ligne). **Ne pas utiliser le bouton WhatsApp de la ligne** : il génère et envoie l'invitation avec le QR sans place.
3. Taper `/relance`, remplacer [prénom], envoyer. Une personne à la fois : pas de liste de diffusion (désactivée par l'agent IA, et un envoi groupé est plus souvent signalé comme indésirable).
4. Quand la personne revient avec « J'ai valide ma place … » : `/merci`, puis **Confirmer** dans la colonne Place.
5. Sans réponse après 48 h : `/relance2`. Après cela, ne plus relancer.
