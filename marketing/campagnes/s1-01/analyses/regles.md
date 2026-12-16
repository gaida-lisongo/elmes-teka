# Analyse de la campagne S1-01 : règles et procédure

Analyse automatique toutes les 5 heures (tâche planifiée). Objectif : savoir **quelle zone de Kinshasa** et **quel angle** attirent le plus de commerçants, pour affiner la présentation et la démonstration.

## Sessions (interne, jamais montré aux prospects)

Meta (Andromeda) diffuse sur tout Kinshasa. En interne, la ville est découpée en 4 sessions : la même conférence, donnée dans 4 zones. `*` = commune où une séance peut être organisée.

| Session | Communes |
|---|---|
| Session 1 | Barumbu*, Ngaliema, Kintambo*, Lingwala, Gombe, Kinshasa |
| Session 2 | Bandalungwa*, Kasa-Vubu, Kalamu, Selembao, Ngiri-Ngiri*, Bumbu |
| Session 3 | Mont-Ngafula*, Kisenso, Limete, Lemba*, Matete, Makala |
| Session 4 | Maluku, Nsele*, Ndjili, Kimbanseke, Masina*, Ngaba |

La commune est celle du commerce, déclarée dans le formulaire. La séance du 19/12 a lieu à Barumbu (Session 1) : les inscrits des autres sessions mesurent la demande pour les prochaines séances.

## Score et classement

- **Score d'une session = nombre d'inscrits** : demandes réelles de ses communes, hors refusées et hors tests (numéros 0899000001 à 0899000006, noms « TEST »).
- Classement de la plus attractive à la moins attractive, à chaque analyse. À égalité : nombre d'invités ou plus.
- Les lieux possibles (`*`) sont aussi classés par demandes de leur commune.

## Angles et publicités

| Ensemble | Angle | `utm_content` |
|---|---|---|
| A | Paix avec le vendeur | `paix` |
| B | Liberté du patron | `liberte` |
| C | Perte chiffrée | `perte` |

- **CPL d'un angle = dépense Meta de l'ensemble ÷ demandes en base portant cet angle.** Les demandes en base font foi : Meta attribue les leads avec des heures de retard.
- Chaque publicité porte l'angle, pas le format (statique, carrousel, GIF, vidéo). Le format se juge sur le CTR, le coût par page vue et les leads attribués par Meta.
- Ne rien conclure sur un angle avant environ 5 demandes et 2 $ de dépense pour cet angle : l'écrire comme tendance.
- Aucune action de dépense (budget, pause, nouvelle publicité) sans accord du fondateur : proposer seulement. Décision prévue le 17/12.

## Changements de diffusion

- 14/12 17:00 : A · Paix et B · Liberté en pause, C · Perte à 5 $/jour. À partir de là, comparer surtout l'évolution de Perte (CPL, demandes par jour, sessions) ; les angles en pause gardent leurs chiffres figés.

## Règle d'arrêt (décision du fondateur, 14/12)

- **Arrêter la campagne S1-01 dès que la Session 1 (zone de Barumbu : Barumbu, Ngaliema, Kintambo, Lingwala, Gombe, Kinshasa) atteint 60 inscrits.** 60 pour 50 places : marge pour les absences.
- Le fondateur autorise à l'avance cette mise en pause : à l'analyse qui constate le seuil, mettre en pause l'ensemble actif (C · Perte, `52552050873190`) avec `meta_adsets` > `update` `status=PAUSED`, le noter ici et dans `visuels/meta-ids.md`, et le signaler en tête du résumé.
- Seule la mise en pause est autorisée d'avance. Toute autre action de dépense (budget, relance, nouvelle publicité) attend son accord.
- Annoncer le seuil : à partir de 50 inscrits en Session 1, le signaler à chaque analyse (le seuil peut être dépassé entre deux analyses).
- Les inscrits des sessions 2 à 4 restent en base pour les séances suivantes : ils ne comptent pas dans le seuil.

- **14/12 vers 21 h 50 :** ciblage de l'ensemble Perte resserré sur les 6 communes de la Session 1 (détail dans `visuels/meta-ids.md`). À partir de là, les nouvelles demandes des sessions 2 à 4 devraient se raréfier ; surveiller le CPL, qui peut monter sur une audience plus petite.

- **15/12 vers 9 h, décision du fondateur :** aucune modification de la campagne jusqu'au 16/12 vers 20 h. Les analyses continuent (constat seulement, pas de nouvelle proposition de changement d'ici là). La pause au seuil de 60 en Session 1 reste autorisée.

- **16/12 vers 8 h 20, décision du fondateur (lève le gel) :** Perte à 3 $ par jour, Liberté réactivé à 2 $ par jour sur la même zone. La règle d'arrêt à 60 inscrits en Session 1 s'applique désormais aux deux ensembles actifs (`52552050873190` et `52552048277990`).

- **16/12 vers 13 h 10, décision du fondateur :** séance du 19/12 ouverte à tout Kinshasa (salle de 40 à 50 places). **Nouvelle règle d'arrêt : 90 inscrits au total (hors refusés), toutes sessions confondues** ; elle remplace le seuil de 60 en Session 1. Le signaler à partir de 75. Seul ensemble actif : Perte, ville entière, 10 $ par jour, fin le 19/12 à 12 h. À partir du 17/12 au soir, le fondateur appelle les invités, confirmés et demandes pour fixer la présence définitive.

- **16/12 vers 17 h 40, décision du fondateur : plus de règle d'arrêt sur le nombre d'inscrits.** La campagne continue même à 200 inscrits et s'arrête seulement le 19/12 à 12 h (fin programmée de l'ensemble Perte). Aucune mise en pause n'est plus autorisée d'avance.

## Procédure (à chaque analyse)

1. Chiffres Meta par publicité : `meta_insights` > `get`, `object=campaign`, `object_id=52552047465790`, `level=ad`, `date_preset=maximum`, `fields=ad_name,adset_name,spend,impressions,inline_link_clicks,actions`, `action_types=lead,offsite_conversion.fb_pixel_lead,landing_page_view,link_click`. En cas d'erreur 1504043, réessayer avec `since`/`until` explicites.
2. Écrire ces lignes dans un fichier temporaire (scratchpad) au format de `analyse_campagne.py` (`ad_name`, `adset_name`, `spend`, `impressions`, `link_clicks`, `lpv`, `meta_leads`).
3. Lancer :
   ```bash
   .claude/skills/elmes-data/scripts/analyse_campagne.py --event-id 6b1e7c9008e5519bbc7e5d35 \
     --meta <fichier>.json --journal marketing/campagnes/s1-01/analyses/journal.csv \
     --rapport marketing/campagnes/s1-01/analyses/rapports/<AAAA-MM-JJ-HHhMM>.md
   ```
4. Ajouter en fin de rapport une section **« Lecture et recommandations »** : évolution depuis le rapport précédent (`journal.csv`), session en tête et pourquoi, angle qui convertit le mieux, ce que cela change pour la présentation et la démonstration (voir `docs/conference-s1/`), limites (retard Meta, petits nombres).
5. Mettre à jour `marketing/campagnes/guide-creatives.md` : ajouter ou corriger les règles (angle, format, message, diffusion) selon les nouveaux chiffres, avec leur preuve, marquer « à confirmer » celles qui reposent sur peu de demandes, et ajouter une ligne au journal des mises à jour (décision du fondateur du 16/12).
6. Commit et push sur la branche de travail (aucune donnée personnelle dans les rapports : seulement des agrégats). Résumer en 5 lignes au fondateur.

## Fichiers

- `journal.csv` : une ligne par analyse (demandes, dépense, CPL, score des 4 sessions, demandes et dépense par angle).
- `rapports/` : un rapport Markdown par analyse.
