# Journal de sessions — ELMES-TEKA

> Un log par session. Ajouter une entrée en début de session et mettre à jour en fin de session.

---

## Session du 29 octobre 2026

### Contexte de démarrage

Suite de la session précédente. Tâche Higgsfield (modèles favoris) complétée et commitée sur `claude/jolly-volta-lbvtrg`.

### Ce qui a été fait

1. **Structure `/docs` créée** — dossier de persistance inter-sessions avec :
   - `README.md` — navigation et statut global
   - `journal.md` — ce fichier
   - `presentation/plan.md` — plan détaillé de la présentation PPTX
   - `presentation/01-introduction.md` — brouillon Chapitre 1
   - `presentation/02-protocole-de-travail.md` — brouillon Chapitre 2
   - `presentation/03-description.md` — brouillon Chapitre 3
   - `presentation/04-benefices.md` — brouillon Chapitre 4
   - `presentation/05-conclusion.md` — brouillon Chapitre 5
   - `frontend-alignment.md` — backlog UI à aligner
   - `backend-alignment.md` — backlog API à aligner

2. **Brouillons initiaux de tous les chapitres** rédigés à partir de `CONTEXT.md`

### Décisions prises

- Langue de la présentation : **français**
- Audience cible : entrepreneurs congolais TPE/PME + investisseurs/partenaires microfinance
- Ton : accessible, concret, orienté bénéfices
- Structure à 3 agents : Rédaction / Frontend / Backend

### Prochaines étapes

- [ ] Valider/affiner chaque chapitre avec l'utilisateur
- [ ] Générer le PPTX une fois les chapitres validés
- [ ] Lancer Agent Frontend pour aligner les pages Login → Dashboard → Stores → etc.
- [ ] Lancer Agent Backend pour vérifier l'adéquation API/features décrites

### Branch

`claude/jolly-volta-lbvtrg` sur `gaida-lisongo/elmes-teka`

---

## Sessions du 11 au 13 décembre 2026

### Contexte de démarrage

Stratégie d'acquisition par conférences TEKA-Talk et publicités Meta (document : https://claude.ai/artifact/SzMfZu1j2Me5TooThqq4kz).

### Ce qui a été fait

1. **Module Événements TEKA-Talk** (fusionné dans `main`, commits `5731467` et `9a98302`) :
   - pages publiques `/evenements`, `/evenements/[slug]` et `/evenements/invitation/[code]` (code `TK-XXXX-XXXX` et QR) ;
   - administration `/platform/evenements` : création en 3 étapes, statuts, invitations WhatsApp/SMS, pointage, souvenirs ;
   - Meta Pixel + API Conversions (`Lead` à la demande, `Purchase` au paiement d'un pack) ;
   - bannière Higgsfield sur `/evenements`.
2. **Agents** dans `.claude/agents/` : `github-ops`, `vercel-deploy`, `web-designer`, `marketing-copywriter`.
3. **Branding de la page Facebook officielle** : canevas https://claude.ai/artifact/1ptY2PYqBXT752bTuNjwgx, couverture, photo de profil, bio.
4. **Contenus** : 3 posts (présentation, philosophie, avantages) et un reel avec voix off « maman friperie, 3 points de vente », tous dans `marketing/` (voir `marketing/README.md`).
5. **Registre de dette technique** créé : `docs/dette-technique.md`.

### Décisions prises

- Pas d'API WhatsApp : liens `wa.me` uniquement.
- Pas de faux témoignages dans les visuels (aucun client à citer pour l'instant).
- L'adresse d'un événement n'est montrée qu'aux invités, et seulement si l'événement est ouvert ou programmé.

### Prochaines étapes

- [ ] Définir les variables Meta et WhatsApp dans Vercel (voir `docs/dette-technique.md`, point 2)
- [ ] Mettre à jour Next.js (point 1)
- [ ] Tester le parcours Événements de bout en bout en production (point 6)
- [ ] Publier la page Facebook, puis les posts et le reel

### Branch

`claude/wizardly-cori-4ttvqq`

---

## Session du 13 décembre 2026 (suite) — prérequis S1, page d'atterrissage, campagne S1-01

### Ce qui a été fait (tout est sur `main`)
- Prérequis S1 corrigés : annulation de vente validée par le patron ; `/onboarding` demande le numéro Mobile Money et affiche le prix réel ; quota de code promo réservé atomiquement ; libellés des packs alignés sur le produit.
- Pages événements : bouton « Demander mon invitation » dans la bannière, barre d'invitation fixe sur téléphone, bloc promo masqué sur les pages de conférence, animations (liste et détail), menu du haut compact sur téléphone.
- Onboarding : menu des étapes adapté au téléphone.
- Campagne Meta S1-01 : `marketing/campagnes/s1-01/campagne.md` + 3 fiches d'assets (paix avec le vendeur, liberté du patron, perte chiffrée).

### Dates publiées
| Conférence | Date | Commune |
|---|---|---|
| S1 — Quand le patron sort, la caisse maigrit | samedi 19 décembre 2026, 16:30 | Barumbu |
| B1 — Trois boutiques, zéro taxi | samedi 26 décembre 2026, 16:30 | Lingwala |
| P1 — Le conseiller qui ne dort jamais | jeudi 31 décembre 2026, 16:30 | Bandalungwa |

### Prochaines étapes
- [ ] Générer les 3 visuels S1-01 (4:5 et 9:16) avec Nano Banana, à partir des prompts des fiches d'assets ; poser le texte avec les gabarits `marketing/sources/gabarits/`
- [ ] Faire valider les accroches en lingala par un locuteur natif
- [ ] Créer la campagne dans le Gestionnaire de publicités (réglages dans `campagne.md`) et la soumettre le 14 décembre au plus tard
- [ ] 16 décembre au soir : premier bilan par angle ; 17 décembre : décision
- [ ] Préparer la campagne B1 avec l'angle gagnant de S1 (lancement vers le 19 décembre)
- [ ] Corriger les crédits IA du Premium avant P1 (dette technique n° 12)

### Accès réseau de l'environnement « elmes-teka »
`d8j0ntlcm91z4.cloudfront.net` (images Higgsfield) et `elmes-teka.vercel.app` (vérification des pages en ligne). `connect.facebook.net` n'est pas autorisé : le pixel ne se charge pas dans les captures, c'est normal.

### Branch
`claude/wizardly-cori-4ttvqq`

---

## Template pour nouvelle session

```
## Session du JJ mois AAAA

### Contexte de démarrage
[Lire README.md + journal.md pour reprendre le fil]

### Ce qui a été fait
-

### Décisions prises
-

### Prochaines étapes
- [ ]

### Branch
`claude/jolly-volta-lbvtrg`
```
