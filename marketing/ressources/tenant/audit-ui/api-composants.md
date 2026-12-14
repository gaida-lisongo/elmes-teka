# API des composants de la refonte (phases 0 et 1)

Document de référence pour les agents des pages. Rien ici ne demande de modifier un fichier hors de votre périmètre.

## Jetons de design (`src/app/globals.css`)

- Couleurs de la charte : `brand-800` = Encre `#102B50` (titres), `brand-500` = Bleu `#124A99` (accent unique), `brand-400` = Accent `#3988FF`, `brand-green` = Vert `#22C55E` (`text-brand-green`, positif ou validé). Les classes TailAdmin `success-*` et `error-*` restent valables pour les états.
- Échelle typographique, 5 niveaux : `text-caption` 12 px (légendes non essentielles seulement), `text-body` 14 px (corps, plancher pour tout texte porteur d'information), `text-value` 16 px, `text-section` 20 px (titre de section), `text-page` 28 px (titre de page). Ajouter `tabular-nums` sur les chiffres.
- `menu-item` et `menu-dropdown-item` ont désormais `min-h-11` (cible de 44 px).

## Devises : JAMAIS de conversion (règle de `brief-devises.md`)

Un montant garde sa devise d'origine (USD ou CDF) partout. Aucun taux, aucun « ≈ », aucune addition de devises différentes. `convertMoney`, `getExchangeRate`, `exchange-rate.ts`, `process.env.EXCHANGE` et `sumTotals` n'existent plus ; `Annee.exchangeRate` reste dans le schéma, inutilisé.

La préférence de l'utilisateur (gestionnaire ET vendeur) est la **monnaie de travail** : `"USD"`, `"CDF"` ou `"ALL"` (« Toutes », défaut). Cookie `elmes-currency` (1 an), changé par le sélecteur à 3 choix de l'en-tête. Un ancien cookie `USD`/`CDF` reste valide ; toute autre valeur vaut `ALL`.
- `USD` ou `CDF` : seules les transactions de cette devise comptent (chiffres, totaux, graphiques, listes, exports). Les autres sont absentes, pas converties.
- `ALL` : tout est affiché, séparé par devise (un total USD et un total CDF), jamais un chiffre mélangé.

### Côté serveur : `getCurrencyScope()` (à appeler dans chaque page/action de lecture financière)

```ts
import { getCurrencyScope } from "@/lib/utils/currency-server";

const { preference, currencies, match } = await getCurrencyScope();
// preference : "USD" | "CDF" | "ALL"   (cookie validé côté serveur)
// currencies : ["USD"] | ["CDF"] | ["USD", "CDF"]
// match      : {} | { currency: "USD" }  -> à fusionner dans tout find / $match

const rows = await Liquidite.find({ tenantId, anneeId, ...match }).lean();

// Agrégation : toujours grouper par devise, jamais de $sum croisé.
await Vente.aggregate([
  { $match: { tenantId, anneeId, ...match } },
  { $group: { _id: "$currency", total: { $sum: "$totalAmount" } } },
]);
```
Fonctions pures de `src/lib/utils/money.ts` (aussi réexportée : `currencyMatch` depuis `currency-server`) : `currencyMatch(pref)`, `currenciesFor(pref)`, `matchesPreference(currency, pref)`, `parsePreference(value)` (valide une valeur externe), `isCurrencyPreference`, `totalsByCurrency(lines, pref)` (`[{ currency, amount }]` dans l'ordre USD, CDF ; filtre par la préférence ; ignore les devises inconnues), `formCurrency(pref)` (devise à présélectionner dans un formulaire : la préférence, sinon USD), `formatAmount`, `formatMoneyText({ amount, currency })` (exports PDF/Excel). Les champs `currency` d'un modèle sans champ `currency` (ex. prix d'article : `Product.price[]`) se filtrent avec `matchesPreference` sur chaque entrée. Ne jamais faire confiance à une devise venue du client : passer par `getCurrencyScope()` / `parsePreference`. `getPreferredCurrency()` renvoie seulement la préférence.

Exports : devise d'origine de chaque ligne ; si la préférence est USD ou CDF, ne contenir que cette devise.

### Afficher un montant : `Money`

```tsx
import Money from "@/components/common/Money";

<Money amount={2300} currency="USD" />                  // « 2 300 USD »
<Money amount={7600000} currency="CDF" className="text-value font-semibold" />
```
Props : `amount`, `currency` (devise d'origine, obligatoire), `className?`. `nativeOnly`, `rate`, `showOriginal` sont acceptés pour compatibilité mais ignorés : les supprimer des pages au passage. `Money` n'a plus d'état (utilisable dans une page serveur comme dans un composant client).

### Totaux : `MoneyTotals` (remplace `MoneyTotal`)

```tsx
import ArgentSummary, { MoneyTotals } from "@/components/common/ArgentSummary";

// lignes { amount, currency } (montant signé : une sortie en négatif)
<MoneyTotals lines={items.map((i) => ({ amount: i.montant, currency: i.currency }))} />
<ArgentSummary label="Solde" main={<MoneyTotals lines={soldeLines} />} details={[...]} />
<MoneyTotals lines={rows} emptyLabel="Aucune vente" className="font-semibold" />
```
Un total par devise présente, l'un sous l'autre. Composant client : il lit la préférence et ne garde que les lignes de cette devise si elle est USD/CDF (affiche alors `0` si aucune ligne, sinon `emptyLabel`, défaut « Aucun montant » en « Toutes »). Pour du texte ou un calcul (résultat = recettes moins charges, par devise) : `totalsByCurrency([...recettes, ...charges.map((l) => ({ ...l, amount: -l.amount }))], preference)`.

### Préférence côté client

```tsx
import { useCurrency } from "@/context/CurrencyContext";

const { preference, currencies, setPreference } = useCurrency();
```
`setPreference` écrit le cookie puis `router.refresh()` : les pages serveur relisent `getCurrencyScope()`. Alias de compatibilité : `currency` (= `preference`, **peut valoir `"ALL"`**, donc plus un `Currency`) et `setCurrency`. `toggleCurrency` et `rate` n'existent plus. Hors provider : `ALL`. Pour présélectionner une devise dans un formulaire : `formCurrency(preference)`. Types : `Currency` (`"USD" | "CDF"`), `CurrencyPreference`, `CURRENCIES`, `CURRENCY_PREFERENCES`, `DEFAULT_PREFERENCE` (`"ALL"`), `DEFAULT_CURRENCY` (`"USD"`, devise de saisie par défaut), `isCurrency`.

### Prix d'article et stock

Un article a un prix par devise (`Product.price[]`). En USD/CDF : prix dans cette devise, sinon écrire « Pas de prix en USD » (jamais de conversion) ; en `ALL` : les prix existants avec leur devise. Valorisation du stock : somme par devise des prix existants dans cette devise ; lignes sans prix signalées et non comptées (voir `src/app/(admin)/stocks/page.tsx`).

## `EmptyState`

```tsx
import EmptyState from "@/components/common/EmptyState";

<EmptyState
  title="Aucun article"
  description="Ajoutez votre premier article pour pouvoir le vendre."
  action={{ label: "Ajouter un article", onClick: () => setOpen(true) }}   // composant client
/>
<EmptyState title="Aucune dette" description="Enregistrez une dette dès que vous empruntez." action={{ label: "Ajouter une dette", href: "/dettes/2026" }} />
```
Sans `"use client"` : `href` fonctionne depuis une page serveur, `onClick` depuis un composant client. Bouton de 44 px, pas d'illustration.

## Formulaires accessibles (rétrocompatible)

- `Input` accepte maintenant `ariaLabel`, `required`, `autoComplete` ; avec `id` et `hint`, le message est relié au champ (`aria-describedby`), `aria-invalid` suit `error`. Les messages (`hint`) passent à 14 px.
- `Select` accepte `id`, `name`, `ariaLabel`, `required`, `disabled`. Le texte par défaut du `placeholder` est désormais « Sélectionner une option ».
- `Label` avait déjà `htmlFor`. Règle : toujours `<Label htmlFor="x">` + `<Input id="x">`, ou `ariaLabel` si aucun libellé visible. `Input` ne génère pas d'`id` tout seul.

## Coque

### `ArgentTabs` (à insérer par l'agent Argent)

```tsx
import ArgentTabs from "@/components/common/ArgentTabs";

<ArgentTabs />            // en haut de chaque page Argent (client ou serveur)
<ArgentTabs slug={slug} />   // facultatif : force le slug (sinon : exercice courant)
```
Cinq onglets : Liquidités, Créances, Dettes (`/liquidites/[slug]`, `/creances/[slug]`, `/dettes/[slug]`), Fonds (`/fonds`), Immobilisations (`/immobilisations`). Onglet actif selon l'adresse (`aria-current="page"`), défilement horizontal à 390 px, cibles de 44 px. Sans exercice, les trois onglets par exercice sont désactivés.

### Exercice courant

`useExercice()` (`src/context/ExerciceContext.tsx`) renvoie `{ exercices, currentSlug, current, pathBase }` : exercice de l'adresse si la page est `/liquidites|creances|dettes/[slug]`, sinon exercice actif du commerce. Le sélecteur de l'en-tête navigue vers le même module pour l'exercice choisi. Sur les pages sans slug (Fonds, Immobilisations, Journal, Clôture, Tableau de bord), il n'affiche que l'exercice actif (étiquette non interactive) : ces pages lisent l'exercice actif côté serveur.

### Menu latéral

`NavItem` accepte `activePrefix` (lien actif sur les sous-adresses), `exerciceBase` (lien vers l'exercice courant) ; `MenuAppSection` accepte `plainTitle`. Le menu vendeur est inchangé. L'icône `task` est disponible en plus des précédentes.
