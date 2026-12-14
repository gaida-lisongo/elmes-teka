# API des composants de la refonte (phases 0 et 1)

Document de référence pour les agents des pages. Rien ici ne demande de modifier un fichier hors de votre périmètre.

## Jetons de design (`src/app/globals.css`)

- Couleurs de la charte : `brand-800` = Encre `#102B50` (titres), `brand-500` = Bleu `#124A99` (accent unique), `brand-400` = Accent `#3988FF`, `brand-green` = Vert `#22C55E` (`text-brand-green`, positif ou validé). Les classes TailAdmin `success-*` et `error-*` restent valables pour les états.
- Échelle typographique, 5 niveaux : `text-caption` 12 px (légendes non essentielles seulement), `text-body` 14 px (corps, plancher pour tout texte porteur d'information), `text-value` 16 px, `text-section` 20 px (titre de section), `text-page` 28 px (titre de page). Ajouter `tabular-nums` sur les chiffres.
- `menu-item` et `menu-dropdown-item` ont désormais `min-h-11` (cible de 44 px).

## Devise d'affichage et `Money`

La préférence « USD | CDF » est stockée dans le cookie `elmes-currency` (1 an), lu par le serveur et par le client. Défaut : `USD` (`DEFAULT_CURRENCY` dans `src/lib/utils/money.ts`). Le bouton de bascule est dans l'en-tête (gestionnaire uniquement). Le taux par défaut du gestionnaire (exercice actif) est fourni par le layout.

### Dans un composant client ou serveur : `Money`

```tsx
import Money from "@/components/common/Money";

<Money amount={2300} currency="USD" />                    // préférence USD : « 2 300 USD »
                                                          // préférence CDF : « ≈ 6 440 000 CDF » + info-bulle
<Money amount={7600000} currency="CDF" showOriginal />    // converti : « ≈ 2 714,29 USD (7 600 000 CDF) »
<Money amount={line.amount} currency={line.currency} nativeOnly />   // Journal, Clôture : jamais converti
<Money amount={x} currency="USD" rate={annee.exchangeRate ?? undefined} className="text-value font-semibold" />
```

Props : `amount`, `currency` (devise d'origine, obligatoire), `rate?` (CDF pour 1 USD ; défaut = taux du layout), `showOriginal?`, `nativeOnly?`, `className?`.
Règles : devise d'origine = devise préférée, ou `nativeOnly` : montant tel quel. Sinon : « ≈ » + montant converti, `title` et texte `sr-only` donnant le taux et le montant d'origine. Taux absent ou invalide : devise d'origine affichée, sans erreur. `Money` est un composant client (il lit le contexte) mais s'importe sans problème dans une page serveur.

Ne jamais additionner des montants de devises différentes : convertir d'abord (`convertMoney`), puis additionner, puis afficher le total avec `<Money amount={total} currency="CDF" nativeOnly />` (le total est exprimé dans la devise de conversion choisie). Pour un total qui doit suivre la préférence : convertir chaque ligne vers `preferred`, puis `<Money amount={total} currency={preferred} />` (même devise, donc sans « ≈ »).

### Fonctions pures (`src/lib/utils/money.ts`), serveur, client et exports

```ts
import { formatMoney, formatMoneyText, formatAmount, convertMoney, isValidRate } from "@/lib/utils/money";

formatAmount(7600000, "CDF");                 // "7 600 000 CDF" (espaces insécables)
convertMoney(2300, "USD", "CDF", 2800);       // 6440000 ; null si taux absent et devises différentes
formatMoney({ amount: 2300, currency: "USD", preferred: "CDF", rate: 2800 });
// { text: "≈ 6 440 000 CDF", original: "2 300 USD", converted: true, tooltip: "Montant d'origine : 2 300 USD. Taux : 1 USD = 2 800 CDF." }
formatMoneyText({ amount, currency, preferred: "USD", nativeOnly: true });   // pour PDF / Excel : devise d'origine
```

Types et constantes : `Currency` (`"USD" | "CDF"`), `CURRENCIES`, `CURRENCY_COOKIE`, `isCurrency`.

### Lire la préférence côté serveur

```tsx
import { getPreferredCurrency } from "@/lib/utils/currency-server";

const preferred = await getPreferredCurrency();   // "USD" | "CDF", jamais d'erreur
```

### Lire / changer la préférence côté client

```tsx
import { useCurrency } from "@/context/CurrencyContext";

const { currency, rate, setCurrency, toggleCurrency } = useCurrency();
```
`setCurrency` écrit le cookie puis appelle `router.refresh()` : les pages serveur sont re-rendues avec la nouvelle devise. Hors provider, `useCurrency` renvoie la devise par défaut sans taux (pas d'erreur).

## Taux de change : `getExchangeRate`

```ts
import { getExchangeRate } from "@/lib/utils/exchange-rate";

const rate = await getExchangeRate(tenantId, anneeId);   // number, 0 si aucun taux
```
Serveur uniquement. Résolution : taux de l'exercice `anneeId` (vérifié comme appartenant au tenant) puis `process.env.EXCHANGE` ; sans `anneeId` : exercice actif du tenant, puis exercice actif le plus récent ayant un taux, puis `EXCHANGE`. `tenantId` peut être `undefined` (repli sur l'environnement). Ne plus lire `process.env.EXCHANGE` ailleurs. Le taux est saisi par le gestionnaire dans la page Exercices (champ facultatif « Taux de change (CDF pour 1 USD) », modifiable même après paiement). Champ du modèle : `Annee.exchangeRate?: number | null`, exposé dans `AnneeListItem.exchangeRate`. Aucune date de taux n'est stockée : l'info-bulle de `Money` indique le taux sans date.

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
