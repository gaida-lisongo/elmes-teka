---
name: elmes-ui
description: "Style visuel et règles UI/UX d'ELMES-TEKA (console admin /platform, puis espace Tenant et Vendeur). À charger AVANT de créer, refondre ou corriger une page, une carte, un tableau, une liste, un graphique, un menu ou une icône dans ELMES-TEKA, ou quand l'utilisateur dit que le rendu fait « ancien », « années 2010 », « AI slop », pas assez moderne, ou que des icônes sont décalées. Contient le kit de composants (src/components/console/ui.tsx), les motifs tirés de ressources/style-graphique, les pièges déjà rencontrés et la procédure de vérification à l'écran obligatoire."
---

# ELMES-TEKA — UI/UX moderne (kit « console »)

Ce skill capitalise la refonte de la console admin (`src/app/(platform)/platform/(secure)/`), validée par l'utilisateur à l'écran.
Il sert de référence pour refaire l'espace **Tenant** et l'espace **Vendeur** dans le même langage visuel.

Lis d'abord `AGENTS.md`, `CONTEXT.md` et `DESIGN-SYSTEM.md` à la racine de `elmes-teka/`. La palette bleu confiance est fixe : `brand-500 #124A99` primaire, `brand-400 #3988FF` accent, `brand-800 #102B50` encre, `brand-25 #F2F6FC` surface. On ne la change jamais. Ce sont la composition et la typographie qui rendent l'interface moderne.

## 1. Règle n°1 : on vérifie à l'écran, pas seulement au compilateur

Un `tsc --noEmit` vert ne prouve rien sur le rendu. C'est la cause racine de l'échec de la première tentative (sous-agents, rendu « AI slop »).

Pour chaque écran touché :

1. Démarre le serveur avec `preview_start` (config `elmes-teka-dev` dans `.claude/launch.json`). Si un autre `next dev` tient déjà le port 3000, réutilise-le.
2. Ouvre la page dans le navigateur intégré et affiche le panneau Browser (`show_pane` « preview ») : l'utilisateur veut **voir** le travail en direct.
3. Prends une capture en **1440×900** (`resize_window`), en **mobile 375** (preset `mobile`), puis en **mode sombre** (bouton thème).
4. Compare à la référence de `ressources/style-graphique/` qui correspond.
5. Contrôle l'absence de défilement horizontal : `document.documentElement.scrollWidth === innerWidth`.
6. Remets le viewport sur `desktop` à la fin.

Si tu délègues à un sous-agent, recopie-lui cette règle mot pour mot, puis fais toi-même une passe visuelle après lui.

Les animations d'entrée n'avancent pas dans un onglet masqué. Si une capture montre des cartes pâles ou absentes, attends 1 s puis reprends-en une avant de conclure à un bug.

**Données réelles :** `MONGO_URI` pointe sur la production. Pendant une vérification, ne clique jamais sur une action destructrice (Suspendre, Supprimer, Envoyer). Ne recopie aucune donnée personnelle dans tes réponses ni dans les commentaires de code.

## 2. Le langage visuel (tiré des 15 références)

| Motif | Références | Implémentation |
|---|---|---|
| **Coque bord à bord** (choix de l'utilisateur : il refuse la marge autour de la carte flottante des références) : fond teinté plein écran, panneaux blancs dessus | — | `(secure)/layout.tsx` : `min-h-screen bg-[#F3F6FB]/80`, aucune marge extérieure, pas de `max-w` |
| **Navigation en pilules centrée** dans un plateau blanc, pilule active pleine | modern, cognify, spaceIQ, abidBoard | `PlatformNav.tsx` : grille `1fr auto 1fr` (logo / nav / contrôles). Jamais de position absolute : elle chevauche le logo |
| **Rail latéral clair** pour l'espace Tenant / Vendeur (≈ 15 rubriques en 7 groupes : trop pour des pilules) : colonne blanche collée au bord gauche, titres de groupe discrets, rubrique active en pilule pleine `brand-500`, icône dans une pastille ronde, repliable en icônes seules | spaceIQ, hrGrow | `src/layout/AppSidebar.tsx` (`SidebarNav` sert aussi au panneau mobile), barre haute `AppHeader.tsx` posée sur le fond teinté |
| **Hamburger** sous 1024 px, panneau déroulant avec navigation, devise, thème et **Déconnexion** | — | Jamais de pastilles qui défilent horizontalement sur mobile |
| **Police géométrique fine** : titres en graisse 300 et 36 px, grands chiffres 300 et 34 px, titres de carte en graisse 400 | toutes | Outfit via `next/font` dans `(platform)/layout.tsx`. DejaVu Sans en gras est ce qui donnait le look « 2010 » |
| **Panneaux blancs sans bordure**, rayon 26 px, ombre très douce | toutes | `<Panel>` |
| **Carte KPI** : icône dans une pastille ronde, libellé, bouton rond ↗ vers le module, grand chiffre fin, mini-histogramme dégradé à droite | abidBoard, cognify, salesIq | `<StatCard bars={...} href=...>` |
| **Carte héros en dégradé** bleu, avec cercles décoratifs | fitness | voir `page.tsx` Supervision et la fiche tenant |
| **Cartes pastel pleines** : pastille de date, barre épaisse, pile d'avatars (« Ongoing Projects ») | modern | `<PastelCard>` + `<AvatarStack>` |
| **Cartes compactes « Task summary »** pour les listes : nom, une ligne courte, barre de progression, pastilles. Le détail complet est au clic, sur une fiche | talentIq | liste Comptes, derniers paiements, événements |
| **Graphiques ApexCharts réels**, barres arrondies pâles avec la barre courante pleine, jauges `radialBar` en demi-cercle. Jamais de SVG dessiné à la main | abidBoard, hrGrow, talentIq | `MonthlyChart.tsx`, `RadialStat.tsx` (`gauge`) |
| **Tableaux** : bandeau d'en-tête gris clair arrondi, avatar + nom + sous-ligne, pastilles de statut, menu « ··· ». Jamais une rangée de boutons en bout de ligne | abidBoard | `table.*` + `rowMenu()` (voir `TenantsClient.tsx`) |
| **Boîte de réception** : cartes de message, l'élément non lu ou ouvert en encre foncée | modern (Inbox) | Tickets |
| **Pastilles de statut** avec point coloré | toutes | `<StatusPill tone>` |
| **Fil d'Ariane** à plusieurs niveaux au-dessus du titre | — | `<Breadcrumb>` ou `PageHeader crumbs` |
| **Chiffres en ligne** dans l'en-tête (icône ronde, libellé, valeur) | crewix, talentIq | `<InlineStat>` |

Les références sombres (dexFusion, watercat) ne servent **pas** de palette. Elles inspirent le mode sombre : fonds `#0A1526` / `#040D1A`, cartes `bg-white/[0.04]`, texte blanc à 90 %.

## 3. Le kit : `src/components/console/ui.tsx`

Réutilise-le avant de créer quoi que ce soit (AGENTS.md § 2). Il fonctionne côté serveur comme côté client.

- `Panel({ title, subtitle, action, index, className })` : le conteneur de base.
- `PageHeader({ crumbs, eyebrow, title, subtitle, actions, aside })` : un en-tête par page, titre `font-light`.
- `Breadcrumb({ items: [{ label, href? }] })`.
- `StatCard` (fichier à part) : `icon, iconColor, label, value, hint, trend, href, bars, index`.
- `InlineStat`, `StatusPill({ tone, dot })`, `ProgressLine({ percent, tone })`, `Avatar({ name, seed, size })`, `Empty({ icon, title, hint, action })`.
- `Segmented({ value, options:[{value,label,count}], onChange })` : filtres en pilules.
- `ArrowLink({ href, label, tone })` : le bouton rond « ↗ ».
- Classes : `table.{wrap,table,th,td,tr}`, `pillButton.{primary,primaryIcon,ghost}`, `searchInput`, `cx()`, `rise(i)`.
- Tons de `StatusPill` : `success | warning | error | info | brand | neutral`.

Le kit partagé vit dans `src/components/console/` (`ui.tsx`, `StatCard`, `ActionMenu`, `RadialStat`, `RingStat`, `AvatarStack`, `PastelCard`) et sert à la console admin comme à l'espace Tenant. Ne le copie jamais : importe `@/components/console/...`. Seuls les composants propres à l'admin (`PlatformNav`, `MonthlyChart`, `CommuneChart`…) restent dans `src/components/platform/`.

## 4. Règles de composition

1. **Un en-tête par page** : `PageHeader` avec fil d'Ariane, titre et une seule action primaire en pilule (`pillButton.primary`).
2. **La rangée de chiffres vient d'abord**, en 4 colonnes à partir de `lg` (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`). Une carte héros en dégradé au plus par page.
3. **Grilles bento en 12 colonnes** à partir de `lg` : `lg:col-span-8` pour le graphique, `lg:col-span-4` pour la jauge ou la liste.
4. **Aucun tableau. Toute liste = cartes compactes**, sur le modèle des « Derniers paiements » du tableau de bord :
   - `list.grid` + `list.card` (`ui.tsx`) ;
   - avatar + titre + une ligne courte ;
   - montant ou chiffre en `list.amount` ;
   - pastille d'état + date en `list.meta` ;
   - actions dans le menu « ··· » (`ActionMenu`), jamais une rangée de boutons ;
   - la carte entière ouvre le détail (`list.stretched` sur le lien, `relative z-10` sur le menu).

   Les `<Table>` de TailAdmin et l'ancien helper `table.*` ne s'utilisent plus. Même un historique dense passe en cartes. Avant de conclure, vérifie : `grep -rln "<Table\|<table" src/app/(platform)` doit être vide.
5. **Le détail est au clic** : le détail complet (email, téléphone, matricule…) va dans une **fiche** ouverte au clic. Une liste ne déballe jamais toutes les colonnes.
6. **Chaque `Panel` a un état vide utile** (`Empty` avec icône, phrase et action), jamais une ligne grise « Aucun… ».
7. **Animation d'entrée** `platform-rise` décalée (`index` / `rise(i)`), 550 ms, désactivée avec `prefers-reduced-motion`. Survol des cartes : `hover:-translate-y-0.5` et léger changement de fond.
8. **Zones cliquables d'au moins 44 px** (boutons ronds `h-10`/`h-11`). Toute carte cliquable est un vrai `<Link>` ou `<button>`, avec `aria-label` sur les boutons-icônes.
9. **Textes en français avec accents** (Répondu, Fermé, Événements). Corrige les anciens libellés sans accent quand tu touches un écran.
10. **Drawer plutôt que modal, partout** (création d'un événement, d'un code promo, édition, confirmation de suppression…).
    - Utilise `Drawer` de `@/components/ui/drawer` : il glisse depuis la droite en pleine hauteur sur ordinateur et devient une feuille par le bas, avec poignée, sur mobile.
    - Le `Modal` centré de TailAdmin n'est plus utilisé dans la console. Dans l'espace Tenant, remplace-le au fil des refontes. Il reste 6 fichiers qui l'importent : `grep -rl "components/ui/modal" src`.
    - Confirmation destructive : encadré rouge + boutons « Annuler » et « Supprimer définitivement » (voir `evenements/ConfirmDeleteModal.tsx`).
11. **N'invente pas de données ni d'indications métier.** Une indication (`hint`) doit être vraie ; dans le doute, ne mets rien. Pas de chiffres fictifs. Un graphique s'appuie sur une agrégation réelle ajoutée côté serveur (exemple : `monthly` dans `getPlatformOverview`).

## 5. Devises (piège déjà rencontré)

Ne jamais additionner ni concaténer USD et CDF. Respecte la préférence existante :

- côté serveur : `getPreferredCurrency()` ;
- côté client : `useCurrency()` / `CurrencyProvider` / `CurrencyToggleButton` (`src/lib/utils/money.ts`).

La devise choisie s'affiche en grand. Les autres apparaissent en retrait (« aussi 60 USD »). Avec « Toutes », une ligne par devise.

## 6. Icônes (piège déjà rencontré)

- Utilise uniquement `@/icons` (SVG via SVGR). Pas d'emoji, pas de bibliothèque externe.
- `next.config.ts` configure SVGR avec `removeViewBox: false`. **Ne retire jamais ce réglage.** Sans `viewBox`, une icône redimensionnée par une classe est rognée et collée en haut à gauche, ce qui la fait paraître décalée partout.
- Taille toujours imposée par le conteneur : pastille `flex h-11 w-11 items-center justify-center rounded-full [&_svg]:h-5 [&_svg]:w-5`, ou `className="h-4 w-4"` directement sur l'icône.
- Après un changement de `next.config.ts`, **redémarre** le serveur de dev.
- Audit rapide dans la console du navigateur : aucune `svg` sans `viewBox` hors ApexCharts.

## 7. Next.js / React (pièges déjà rencontrés)

- **Tout élément `fixed` (Drawer, panneau, toast) doit sortir de la coque.** La carte flottante a un `backdrop-filter` : un parent avec `backdrop-filter` ou `transform` devient le repère des enfants `fixed`, qui se retrouvent alors décalés ou débordent. Le `Drawer` passe donc par `createPortal` vers `.platform-console` (pour garder la police) ou, à défaut, vers `document.body`.

- Un composant client ne doit **jamais importer un modèle Mongoose**. Les constantes et types vont dans un fichier à part (exemple : `@/lib/partners/constants`), sinon tout le bundle navigateur plante.
- Données initiales chargées côté serveur dans `page.tsx`, sérialisées (ObjectId → string, Date → ISO), puis passées au client (AGENTS.md § 4).
- `params` et `searchParams` sont des `Promise` (Next 16) : `const { id } = await params`.
- Lint React 19 : pas de `setState` synchrone dans un `useEffect`.
  - Pour réinitialiser un formulaire, remonte le composant avec une `key`.
  - Pour fermer un menu au changement de page, mémorise la page d'ouverture (`openOn === pathname`).
- Ne mute pas une valeur renvoyée par une API du navigateur (`tab.location.href = …`) : utilise `tab.location.assign(url)`.
- Fichiers en CRLF : pour une modification scriptée, normalise en `\n` puis restaure le CRLF. Un script Python en mode texte sous Windows réécrit tout en CRLF sans prévenir : `open(..., newline='')`.
- Une fonction exportée d'un fichier `"use client"` ne peut pas être **appelée** depuis un composant serveur (elle devient une référence client). Mets les utilitaires purs (libellés, formats) dans un module neutre (ex. `dashboard/labels.ts`).
- `@/lib/payments/pricing` charge des modèles Mongoose : un composant client n'en prend que les **types** ; les constantes passent en props depuis le serveur. Le paquet `server-only` n'est pas installé.
- Le `Button` de TailAdmin impose `rounded-lg` avant ton `className` : `rounded-full` ne s'applique pas de façon fiable. Utilise `pillButton.*` du kit.
- Listes en cartes : `hover:-translate-y-0.5` crée un contexte d'empilement et le menu « ··· » ouvert passait sous la carte suivante. Corrigé dans `list.card` (`hover:z-20 focus-within:z-20`) : garde ces classes si tu écris une carte à la main.
- Montants : la fine espace insécable (U+202F) d'`Intl` disparaît avec l'interlettrage serré de `.num` en Outfit. `Money` la remplace par une espace insécable normale : affiche toujours un montant via `Money` / `MoneyFigure`, jamais `formatAmount` brut dans un grand chiffre.
- `MoneyFigure` : avec « Toutes », des lignes à 0 donnent « 0 USD / 0 CDF » ; filtre les devises sans mouvement si ce n'est pas l'intention. Dans une carte héros en dégradé bleu, n'utilise pas `signed` (vert et rouge illisibles sur le bleu).
- Vérification : la classe `dark` ajoutée par JavaScript avant l'hydratation est retirée par le ThemeProvider (ajoute-la page chargée), et ApexCharts garde alors ses couleurs claires (seul le vrai bouton de thème met `useTheme` à jour). L'émulation du viewport peut sauter : refais `resize_window` juste avant chaque contrôle de `scrollWidth`. En 1440, 1425 = barre de défilement verticale, pas un débordement.
- Pages réservées au vendeur (`/commandes`, `/depenses`, vue vendeur de `/stocks/[slug]`) : une session tenant y est redirigée. Elles ne sont vérifiées qu'avec une vraie session vendeur, jamais avec une route d'aperçu laissée dans le code.
- **Calculs métier : `src/lib/business/rules.ts` est la seule règle.** Recette = vente CONFIRMED/PAID/DELIVERED, charge = dépense APPROVED (statut du document, montant `totalAmount`), en attente affiché à part, un total par devise, mois et « aujourd'hui » à l'heure de Kinshasa. Aucune agrégation ne code un statut en dur ; confronte toujours les totaux d'une nouvelle page à ceux du tableau de bord.
- Un `Segmented` dans la prop `action` d'un `Panel` écrase titre et sous-titre sur mobile : place-le dans le corps du panneau. Garde courts les titres et libellés de série de `BarSeriesChart` (sinon ses onglets défilent). Pour deux séries par mois (recettes et charges), utilise `comptabilite/journal/FlowChart.tsx`.
- `StatCard` avec `bars` : le chiffre passe à 28 px (34 px en 2xl) pour ne pas être rogné par le mini-histogramme.
- ESLint `react-hooks/purity` refuse `Date.now()` dans le rendu, même serveur : calcule-le dans une fonction de module.
- Onglet en arrière-plan : l'animation du Drawer reste figée et il paraît rogné ; `document.getAnimations().forEach(a => a.finish())` avant de conclure à un bug. Après un `populate`, `.toString()` sur le champ ne donne pas l'identifiant (`?._id?.toString()`).
- Vérifications avant de conclure :
  - `node node_modules/typescript/bin/tsc --noEmit -p .` (`npx tsc` est cassé dans cet environnement) ;
  - `node node_modules/eslint/bin/eslint.js <dossiers>` ;
  - `pnpm build` avant tout déploiement.

## 8. Procédure pour refondre un espace (Tenant, Vendeur…)

1. Ouvre chaque page existante et capture-la (bureau + mobile) avant de toucher au code.
2. Associe chaque page à un motif du § 2 :
   - tableau de bord → bento ;
   - liste → cartes compactes + fiche ;
   - page de détail → tableau de bord (carte héros, entonnoir ou chiffres clés, graphique de répartition, puis la liste) ;
   - formulaire → Drawer latéral, multi-étapes si complexe (AGENTS.md § 5).
3. Refais d'abord le **layout** (coque, navigation, police), car tout le reste en hérite. Vérifie-le à l'écran.
4. Puis page par page : en-tête, rangée de chiffres, panneaux. Capture après chaque page, en bureau, mobile et sombre.
5. Ajoute les agrégations réelles manquantes côté serveur (`src/lib/...`) quand un graphique en a besoin. Respecte l'isolation par tenant (AGENTS.md § 6) : le `tenantId` vient toujours de la session.
6. Termine par `tsc`, `eslint`, `pnpm build`, puis un rapport : fichiers, choix, points à tester, limites.

## 9. Fichiers de référence

- Coque : `src/app/(platform)/layout.tsx` (police) et `src/app/(platform)/platform/(secure)/layout.tsx` (carte flottante).
- Fond et animation : fin de `src/app/globals.css` (`.platform-console`, `.num`, `.platform-rise`).
- Navigation : `src/components/platform/PlatformNav.tsx`.
- Tableau de bord bento : `src/app/(platform)/platform/(secure)/page.tsx`.
- Liste en cartes + menu « ··· » + Drawers : `tenants/TenantsClient.tsx`.
- Fiche détail (profil, héros, parrainage, historique) : `tenants/[id]/page.tsx` + `getTenantDetail` (`src/lib/platform/data.ts`).
- Détail en tableau de bord (carte héros avec la date et le compte à rebours, entonnoir, graphique ApexCharts par commune cliquable pour filtrer, jauge de présence) : `evenements/[id]/EventDetailClient.tsx` + `src/components/platform/CommuneChart.tsx`.
- Drawer partagé : `src/components/ui/drawer/Drawer.tsx` (animations `drawer-panel-in` / `drawer-backdrop-in` en fin de `globals.css`).
- Boîte de réception : `tickets/TicketsClient.tsx`. Cartes d'événements avec pastille de date : `evenements/EventsClient.tsx`.
- Graphiques : `src/components/platform/MonthlyChart.tsx`, `src/components/console/RadialStat.tsx`.
