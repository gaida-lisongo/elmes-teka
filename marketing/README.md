# Marketing — Page officielle ELMES-TEKA

Visuels et textes pour la page Facebook / Instagram d'ELMES-TEKA, depuis laquelle tournent les publicités Meta.
Images générées avec Higgsfield, composition (logo, textes) faite avec des gabarits HTML capturés par Playwright, vidéo montée avec ffmpeg.

Liens utiles :

- Canevas de branding (charte, avatar, couverture, publicités, story) : https://claude.ai/artifact/1ptY2PYqBXT752bTuNjwgx
- Stratégie d'acquisition (TEKA-Talk + Meta) : https://claude.ai/artifact/SzMfZu1j2Me5TooThqq4kz

## Contenu

| Dossier | Fichiers | Usage |
|---|---|---|
| `page-facebook/` | `couverture-facebook-1640x624.png`, `photo-profil-1080.png`, `bio-page.txt` | À placer sur la page. La couverture utilise la photo de la commerçante en fond. |
| `posts/` | `post-1-presentation-page.png`, `post-2-philosophie.png`, `post-3-avantages.png`, `textes-des-posts.txt` | 3 posts 1080×1350 : présentation de la page, philosophie, avantages. Textes de publication dans le `.txt`. |
| `reels/maman-friperie/` | `reel-elmes-teka-maman-friperie.mp4`, `legende-reel.txt`, `audio/` | Reel 31 s, 1080×1920, voix off FR + musique. 5 bénéfices pour une maman qui tient 3 points de vente de friperie. |
| `evenements/s1`, `b1`, `p1` | `fiche.md` + couvertures | Fiches prêtes à recopier dans `/platform/evenements` pour les TEKA-Talk S1, B1 et P1, avec leurs couvertures (version recommandée + variante). |
| `campagnes/s1-01/` | `campagne.md` + `assets/` | Campagne Meta de S1-01 : réglages du Gestionnaire de publicités, URL suivies, calendrier de décision, et une fiche par angle testé (paix avec le vendeur, liberté du patron, perte chiffrée). |
| `sources/higgsfield/` | Photos brutes Higgsfield | Fonds réutilisables pour de nouveaux visuels. `teka-talk-conference.png` est la version d'origine de `public/images/evenements/hero-teka-talk.webp`. |
| `sources/gabarits/` | HTML + `shot.js` | Gabarits pour régénérer couverture, posts et calques texte du reel. |

### Titre du reel

**Maman, 3 points de vente de friperie ? Voici 5 choses qui changent tout**

Variantes : « 3 friperies, 1 seul téléphone : la méthode des mamans organisées » ; « Vous ne pouvez pas être partout. ELMES-TEKA, oui. »

À la publication, ne pas ajouter de musique Meta par-dessus : elle couvrirait la voix off.

## Charte rappel

- Couleurs : Encre `#102B50`, Bleu confiance `#124A99`, Bleu accent `#3988FF`, Vert action `#22C55E` / `#4ADE80`, Fond `#F2F6FC`.
- Police : Outfit. Logo et symbole : `public/images/logo/`, avatar : `public/images/brand/avatar-1080.png`.
- Ton : direct, vouvoiement, l'argent d'abord, respectueux, local. Pas d'emoji ni de pictogrammes Unicode.
- Pas de faux témoignages : ELMES-TEKA n'a pas encore de clients à citer.

## Régénérer un visuel

Prérequis : Chromium + Playwright (`require('playwright')`), ffmpeg.

```bash
# Couverture (gabarit, sortie)
node marketing/sources/gabarits/page-facebook/shot.js "$PWD/marketing/sources/gabarits/page-facebook/cover2.html" /tmp/couverture.png

# Posts : capture p1/p2/p3.html dans le dossier des gabarits
node marketing/sources/gabarits/posts/shot.js "$PWD/marketing/sources/gabarits/posts"

# Calques texte du reel (s0..s6.png, fond transparent)
node marketing/sources/gabarits/reel/shot.js "$PWD/marketing/sources/gabarits/reel"
```

Les gabarits chargent la police Outfit depuis Google Fonts : il faut un accès réseau à `fonts.googleapis.com` et `fonts.gstatic.com`.

### Montage du reel

1. Chaque scène = photo `sources/higgsfield/reel-friperie-N.png` avec léger zoom + calque `sN.png` par-dessus.
2. Durées finales : intro 6 s, 5 bénéfices de 4,5 s, outro 5 s, fondus de 0,4 s (offsets 5.6 / 9.7 / 13.8 / 17.9 / 22.0 / 26.1).
3. Voix off `audio/vo0..vo6.mp3` posée à 0.3 / 5.8 / 9.9 / 14.0 / 18.1 / 22.2 / 26.3 s.
4. Musique `audio/music.mp3` à 55 %, abaissée sous la voix (`sidechaincompress`), fondus d'entrée et de sortie, normalisation `loudnorm I=-14`.

Voix : ElevenLabs v4 Turbo, voix « Celine » (Higgsfield). Musique : ElevenLabs Music v2.5, instrumental afro-pop / rumba, 30 s.
