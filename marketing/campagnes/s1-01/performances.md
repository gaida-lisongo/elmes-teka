# S1-01 — Suivi des performances

> Un relevé par jour. Les chiffres viennent de l'API Meta (insights par publicité) et du tableau `/platform/evenements` (demandes réelles).
> Meta compte les conversions avec plusieurs heures de retard : toujours comparer avec les demandes réelles du site.

## Relevé du 14/12/2026, 07:45 (heure de Kinshasa), environ 8 h après le lancement

| Ensemble | Pub diffusée | Dépense | Impressions | Couverture | Clics lien | CTR | Arrivées page |
|---|---|---|---|---|---|---|---|
| A · Paix | Statique | 0,38 $ | 443 | 439 | 8 | 1,8 % | 4 |
| B · Liberté | Statique | 0,43 $ | 512 | 489 | 9 | 1,8 % | 6 |
| C · Perte | Statique | 0,90 $ | 723 | 711 | 50 | 6,9 % | 23 |
| **Total** | | **1,71 $** | **1 678** | **~1 640** | **67** | **4,0 %** | **33** |

- Carrousels, GIF et vidéos : 0 impression (Meta concentre le budget sur une pub par ensemble au démarrage).
- Demandes réelles sur le site : **3** (un enseignant et un commerçant de la commune de Kinshasa, une imprimerie de Masina). Coût : ~0,57 $ par demande si elles viennent toutes des publicités.
- Meta, côté publicités : 0 Lead attribué. Côté pixel : 4 événements Lead reçus entre 00:00 et 01:00 (navigateur + serveur). Le suivi fonctionne ; l'attribution aux publicités arrive en retard.
- Arrivées sur la page / clics : 49 %. La moitié des clics n'attend pas le chargement de la page.

Décisions : ne rien changer. Qualifier les 3 demandes (ont-elles au moins un vendeur ?). Prochain relevé le 15/12.
