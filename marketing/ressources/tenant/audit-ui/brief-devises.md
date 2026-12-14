# Règle des devises (remplace la section D1 du plan et les décisions 1 du brief) : DÉCISION DE L'UTILISATEUR

**Ne jamais convertir une devise en une autre.** Plus de taux de change, plus de « ≈ », plus d'addition de devises différentes, nulle part (gestionnaire comme vendeur, affichage, calculs, analyses, exports).

## Principe
- Chaque transaction garde sa devise d'origine (USD ou CDF) et n'est jamais réécrite.
- Le gestionnaire et le vendeur choisissent **la monnaie sur laquelle ils travaillent** : préférence mémorisée (cookie `elmes-currency`), bouton dans l'en-tête à côté du thème, pour les DEUX rôles.
- Trois valeurs : `USD`, `CDF`, `ALL` (« Toutes »). Valeur par défaut : `ALL`.
  - `USD` ou `CDF` : on ne remonte, pour l'analyse et la présentation, que les transactions de cette devise (ventes, dépenses, liquidités, créances, dettes, fonds, immobilisations, journal, totaux, analyses, graphiques, promotions et audiences). Les autres sont absentes des chiffres, pas converties.
  - `ALL` : tout est affiché, mais **séparé par devise** : un total USD et un total CDF côte à côte (jamais un chiffre mélangé), un tableau peut lister les lignes avec la devise de chaque ligne.
- Un prix d'article existe par devise (`Product.price[]`). En mode `USD` ou `CDF`, on affiche le prix dans cette devise ; s'il n'existe pas, on écrit « Pas de prix en USD » (jamais de conversion). En `ALL`, on affiche les prix existants avec leur devise.
- Valorisation de stock : somme par devise des prix existants dans cette devise ; les lignes sans prix dans la devise sont signalées et non comptées.
- Exports (PDF, Excel, Dossier de financement) : devise d'origine de chaque ligne ; si la préférence est USD ou CDF, l'export ne contient que cette devise.

## À supprimer ou neutraliser
- `process.env.EXCHANGE` et `getExchangeRate`, le champ « Taux de change » du formulaire d'exercice, la validation serveur du taux, `convertMoney`, les « ≈ », toute mention « taux » dans l'interface et le guide. Le champ `exchangeRate` du modèle `Annee` : le retirer de l'interface et des actions ; laisser la propriété optionnelle dans le schéma pour ne pas casser les documents existants (non lue nulle part).
- Les agrégations (`$sum`) qui additionnent des montants de devises différentes : toujours `$group` par `currency` (ou `$match` sur la devise choisie).

## Technique
- Helper serveur unique : `getCurrencyScope()` → `{ preference: "USD"|"CDF"|"ALL", match: {} | { currency: "USD" } }` à partir du cookie ; chaque requête de lecture financière applique `match`. Ne jamais faire confiance à une devise passée par le client sans la valider (`USD`/`CDF`/`ALL`).
- Composant `Money` : affiche le montant dans sa devise d'origine, rien d'autre (aucune conversion, aucune info-bulle de taux). Composant de totaux : un total par devise présente dans les données.
- Les montants de l'interface restent formatés fr-FR, `tabular-nums`, symbole après le nombre.
