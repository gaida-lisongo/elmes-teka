Refonte complète de l'espace Tenant (et Vendeur) d'ELMES-TEKA, dans le même langage visuel que la console admin /platform déjà livrée en production.

## Avant tout

1. Lis `AGENTS.md`, `CONTEXT.md` et `DESIGN-SYSTEM.md` à la racine de `elmes-teka/`.
2. Charge le skill `elmes-ui` (`.claude/skills/elmes-ui/SKILL.md`) et applique-le à la lettre. C'est la référence validée : motifs, kit de composants, règles de composition, pièges déjà rencontrés, procédure de refonte.
3. Lis le code de référence de la console admin avant d'écrire quoi que ce soit :
   - `src/components/platform/ui.tsx` (Panel, PageHeader, Breadcrumb, StatCard, StatusPill, Segmented, Empty, `list.*`) ;
   - `src/components/platform/ActionMenu.tsx`, `PlatformNav.tsx`, `MonthlyChart.tsx`, `RadialStat.tsx`, `CommuneChart.tsx` ;
   - `src/app/(platform)/platform/(secure)/` : `layout.tsx`, `page.tsx` (tableau de bord), `paiements/`, `tenants/`, `tenants/[id]/`, `evenements/[id]/`.
   Réutilise ce kit : déplace-le ou réexporte-le pour qu'il serve aux deux espaces, sans jamais le copier.
4. `.env` contient de vrais identifiants et `MONGO_URI` pointe sur la base de production, avec de vraies entreprises et de vraies données personnelles.
   - Pendant les vérifications, ne clique jamais sur une action qui écrit en base : Enregistrer, Supprimer, Valider, Envoyer, Suspendre, Clôturer…
   - Ouvrir un Drawer puis le fermer avec Échap est permis.
   - Ne recopie aucune donnée personnelle réelle dans tes réponses ni dans les commentaires de code.

## Périmètre

Tout l'espace connecté du tenant et du vendeur, sous `src/app/(admin)/` :

- **Coque :** `layout.tsx`, `src/layout/AppSidebar.tsx`, `AppHeader.tsx`, `AdminLayoutClient.tsx`.
- **Pilotage :** `dashboard`, `intelligence`, `advisor`.
- **Organisation :** `stores`, `agents` (vendeurs), `annees` (exercices), `onboarding`, `profile`.
- **Catalogue et stock :** `products`, `stocks`, `stocks/[slug]`.
- **Ventes et clients :** `commandes/[slug]`, `clients`, `clients/[code]`.
- **Finances :**
  - `depenses/[slug]`, `creances/[slug]`, `dettes/[slug]` ;
  - `fonds`, `liquidites/[slug]`, `immobilisations` ;
  - `comptabilite/journal`, `comptabilite/cloture`.
- **Composants partagés de ces pages :** `src/components/` (tous sauf `platform/`), au fur et à mesure qu'ils sont touchés.

Hors périmètre : les pages de démonstration TailAdmin (`(ui-elements)`, `(chart)`, `(forms)`, `(tables)`, `blank`, `calendar`). Ne les modifie pas, sauf si la barre latérale y mène. Dans ce cas, signale-le avant de toucher à quoi que ce soit.

## Ce qui est attendu

- **Coque bord à bord :** police Outfit, fond teinté plein écran, aucune marge extérieure, pas de largeur maximale.
- **Navigation :** une barre latérale claire. Sous 1024 px, un hamburger avec Déconnexion, devise et thème.
  - Avant de choisir entre pilules en haut et rail latéral, regarde les références de `ressources/style-graphique/` : le tenant a beaucoup plus de rubriques que l'admin.
  - Propose ton choix avec une capture avant de généraliser.
- **Chaque page :**
  - `PageHeader` avec fil d'Ariane à plusieurs niveaux ;
  - rangée de `StatCard` ;
  - panneaux en grille bento en 12 colonnes ;
  - un état vide utile dans chaque panneau.
- **Tableaux de bord et pages de détail** (exercice, commande, stock, client, créance…) : en tableau de bord, avec une carte héros en dégradé, des chiffres clés, de vrais graphiques ApexCharts, puis les listes.
- **Aucun tableau.** Toute liste devient une grille de cartes compactes sur le modèle « Derniers paiements » (`list.grid` / `list.card`), avec les actions dans `ActionMenu` et le détail au clic. À la fin, `grep -rln "<Table\|<table" src/app/(admin) src/components` ne doit plus remonter que les pages de démonstration.
- **Drawer partout, plus aucun Modal centré.** Il reste 5 fichiers qui importent `@/components/ui/modal` ; trouve-les avec `grep -rl "components/ui/modal" src`. Les formulaires complexes restent multi-étapes (AGENTS.md § 5).
- **Devises :** respecte `CurrencyContext`, `CurrencyToggleButton` et `getPreferredCurrency`. N'additionne et ne concatène jamais USD et CDF.
- **Icônes :** uniquement `@/icons`, dimensionnées par leur conteneur. Ne touche pas au réglage SVGR `removeViewBox: false` de `next.config.ts`.
- **Graphiques :** sur de vraies agrégations côté serveur, isolées par tenant. Le `tenantId` et le `storeId` viennent toujours de la session, jamais du client (AGENTS.md § 6). Aucune donnée fictive.
- **Rôle vendeur :** ne lui montre que sa boutique et ses opérations autorisées. Vérifie chaque page avec les deux rôles quand c'est possible.
- **Aucune régression fonctionnelle.** Chaque action existante (Server Actions, formulaires, Pusher, exports PDF et Excel) doit rester joignable après la refonte.

## Méthode (obligatoire)

1. Crée une branche à partir de `main` à jour (`git fetch` puis `git checkout -b refonte-tenant origin/main`). Ne pousse sur `main` qu'avec mon accord explicite.
2. Démarre le serveur avec `preview_start`, affiche le panneau Browser et garde-le visible pendant tout le travail : je veux voir chaque page en direct.
3. Avant de modifier une page, capture-la en bureau 1440 px et en mobile 375 px.
4. Commence par la coque (layout, navigation, police) et fais-moi valider la capture. Enchaîne ensuite page par page, dans l'ordre du périmètre.
5. Après chaque page :
   - captures en bureau 1440, mobile 375 et mode sombre ;
   - aucun défilement horizontal (`scrollWidth === innerWidth`) ;
   - `tsc` puis `eslint` sur les fichiers touchés ;
   - un commit par page sur la branche.
6. Ne déclare jamais une page finie sur la seule foi de `tsc` : il faut l'avoir vue à l'écran. Si tu délègues à un sous-agent, recopie-lui cette règle mot pour mot, puis refais toi-même la vérification visuelle après lui.
7. Utilise `node node_modules/typescript/bin/tsc --noEmit -p .` et `node node_modules/eslint/bin/eslint.js <dossiers>` : `npx tsc` est cassé dans cet environnement. Lance `pnpm build` avant toute demande de mise en production.
8. À chaque nouvelle règle ou nouveau piège découvert, mets à jour le skill `elmes-ui` pour qu'il reste la référence unique.

## Rapport final

Donne, page par page :
- ce qui a changé ;
- les fichiers modifiés ;
- ce qui a été vérifié à l'écran ;
- les points à tester manuellement ;
- les limites restantes.

Termine en me demandant si je veux fusionner dans `main` pour la mise en production.
