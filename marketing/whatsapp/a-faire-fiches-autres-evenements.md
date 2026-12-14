# À faire : fiches WhatsApp des autres TEKA-Talk

Passation pour une nouvelle session. Créer, pour chaque événement ouvert **autre que S1-01** (en publicité), ce qui existe déjà pour S1-01 :

1. **3 images de fiche catalogue** (Gold, Argent, Bronze) : reprendre `marketing/whatsapp/catalogue/src/` (`build.py`, `shot.js`, `place-*.html`, `ad.css`, `fmt.css`, `logo.svg`). Les images S1-01 sont `catalogue/s1-01-place-{gold,argent,bronze}.jpg` : même gabarit, titre, date, lieu et photo de fond propres à chaque événement.
2. **Textes des fiches** dans `catalogue.md` (même structure que les 3 fiches S1-01) : nom « TEKA-Talk [date courte] · Place Gold (devant) »…, description, prix 0, code article `B1-01-GOLD`…, lien `https://elmes-teka.vercel.app/evenements/[slug]/place/gold` (argent, bronze).
3. **Connaissances de l'agent** (`agent-connaissances.md`) : ajouter une fiche par événement dans « Événements ouverts » (titre exact, slug, date, horaires, lieu, places, pour qui, contenu, à apporter, phrase de félicitation), puis régénérer le PDF : `python3 marketing/whatsapp/docs-src/build.py` (nécessite `pip install markdown`).
4. **Réponses rapides** (`reponses-rapides.md`) : les réponses marquées « (événement) » sont écrites pour S1-01 ; ajouter des variantes par événement si besoin (ex. `/relance-b1`).

Voir aussi la liste « Nouvel événement : ce qu'il faut mettre à jour » dans `README.md`.

## Événements concernés (lus en base le 14/12/2026)

| Édition | Titre | Slug | Pack | Date et heure (Kinshasa) | Durée | Lieu |
|---|---|---|---|---|---|---|
| B1-01 | Trois boutiques, zéro taxi | `b1-trois-boutiques-zero-taxi` | Business | samedi 26/12/2026, 16:30 | 1 h 30 | Workspace Group, Lingwala |
| P1-01 | Le conseiller qui ne dort jamais | `le-conseiller-qui-ne-dort-jamais` | Premium | jeudi 31/12/2026, 16:30 | 1 h 30 | Workspace Group, Bandalungwa |

Accroches : B1-01 « Suivez tous vos points de vente sans quitter votre chaise. » ; P1-01 « Posez enfin à vos chiffres la question que personne n'a su vous répondre. »

Détails complets (résumé, programme, public, critères) : skill `elmes-data`, `q.sh "evenements"` (lecture seule de la production), ou la fiche publique `/evenements/[slug]`. Vérifier ces données avant de rédiger : elles peuvent avoir changé.

## Règles

- Charte : vouvoiement, pas d'emoji, pas de faux témoignage, ne pas prêter de caractéristiques personnelles au lecteur.
- Le titre dans l'agent doit être identique à celui de la plateforme (l'agent le retrouve dans les messages automatiques).
- Ne pas toucher à S1-01 ni aux publicités Meta en cours.
