---
name: elmes-data
description: Lire et analyser les données de production ELMES-TEKA (commerces, boutiques, ventes, produits, stock, approvisionnements, dépenses, crédits du conseiller IA, événements TEKA-Talk et demandes d'invitation) via l'API agent en lecture seule. À utiliser pour toute analyse de performance, suivi d'usage, cohorte, relance ou vérification de chiffres « en base », au lieu de supposer ou de se fier aux seuls chiffres Meta.
---

# elmes-data — analyse des données ELMES-TEKA

La base MongoDB n'est pas joignable directement depuis un environnement cloud (connexion TCP refusée, IP de sortie variable). On passe par l'API agent du site, **en lecture seule** :

```bash
.claude/skills/elmes-data/scripts/q.sh "analytics?view=overview" | jq
```

Clé : `CLAUDE_AGENT_SECRET` (en-tête `x-agent-key`), enregistrée comme secret réseau de l'environnement pour `elmes-teka.vercel.app` : le proxy l'ajoute. Ne jamais l'afficher, la demander dans la conversation ni l'écrire dans un fichier. Réponse 401 : le secret n'est pas enregistré ou a changé, demander à l'utilisateur de le saisir (outil `request_credential`, hôte `elmes-teka.vercel.app`, en-tête `x-agent-key`).

## Points d'accès

| Appel | Contenu |
|---|---|
| `analytics?view=overview` | Comptes par statut (utilisateurs, commerces, vendeurs), boutiques, exercices par pack et statut, produits, commandes (toutes et vendues sur la période), événements et demandes |
| `analytics?view=tenants` | Par commerce : nom, slug, statut, date d'inscription, code promo, exercice actif (pack, dates, crédits IA utilisés), boutiques, vendeurs, produits, ventes de la période par devise, dernière vente, approvisionnements, dépenses |
| `analytics?view=sales` | Ventes par jour (fuseau Kinshasa) et devise, par boutique, commandes par statut, promotions utilisées |
| `analytics?view=products` | Produits les plus vendus (quantité, montant, nombre de commandes) |
| `analytics?view=stock` | Entrées de stock par boutique et statut, demandes d'approvisionnement par statut, produits par statut |
| `analytics?view=expenses` | Dépenses par catégorie, nature (fixe, variable) et devise |
| `analytics?view=ai` | Conseiller IA : crédits attribués et consommés par exercice. Les conversations ne sont pas enregistrées. |
| `evenements` | Événements TEKA-Talk et compteurs de demandes par statut |
| `evenements?id={eventId}` | Un événement et ses demandes (nom, téléphone, commune, activité, place, statut, source, dates) |

Paramètres de `analytics` : `from`, `to` (AAAA-MM-JJ, défaut 30 derniers jours, 400 jours maximum), `tenantId` (un seul commerce), `limit` (1 à 500, défaut 50).

## Règles de lecture

- Montants : toujours séparer **USD** et **CDF**, ne jamais les additionner.
- « Vendu » = commande `CONFIRMED`, `PAID` ou `DELIVERED` (règle de `src/lib/business/rules.ts`) ; les `PENDING` sont à part (`pendingInRange`). Dépenses = document `APPROVED`.
- Écarter les données de test (noms « TEST », numéros 0899000001 à 0899000006, compte de démonstration « Alimentation Papa José ») et le dire dans l'analyse.
- Dates en heure de Kinshasa (UTC+1).
- Croiser avant de conclure : une campagne Meta se juge sur les demandes réellement en base (`evenements`), pas seulement sur l'attribution Meta, qui arrive avec plusieurs heures de retard.
- Données personnelles (noms, téléphones des invités) : les utiliser pour le travail demandé (relances, listes), ne jamais les envoyer à un service externe ni les écrire dans un fichier commité.

## Analyses types

- **Santé de la plateforme** : `overview` puis `tenants` ; commerces actifs = au moins une vente sur la période ; repérer les inscrits sans boutique, sans produit ou sans vente (blocage à l'activation).
- **Activation et cohortes** : `tenants` sur une longue période ; grouper par semaine d'inscription ; étapes inscription → boutique → produit → première vente ; délai jusqu'à la première vente.
- **Performance commerciale** : `sales` (tendance journalière, jours creux, boutiques), `products` (top ventes), panier moyen = montant / nombre par devise.
- **Stock et achats** : `stock` (entrées par boutique, approvisionnements en attente ou refusés) rapproché de `products`.
- **Usage du conseiller IA** : `ai` ; part des exercices Premium qui consomment des crédits.
- **TEKA-Talk** : `evenements` puis `evenements?id=` ; entonnoir Demande → Invité → Confirmé → Présent → Client, par source (`utm`), par place, par commune ; liste des demandes sans place à relancer.

Présenter les résultats avec les chiffres exacts lus, la période et les filtres appliqués, et signaler les limites (données de test, champs absents).

## Étendre

Une analyse demande une donnée absente : ajouter une vue dans `src/app/api/agent/analytics/route.ts` (agrégats, lecture seule, jamais de secret ni de champ `marketing`), puis mettre à jour ce tableau. Lancer `pnpm build` et faire valider la mise en production par l'utilisateur.
