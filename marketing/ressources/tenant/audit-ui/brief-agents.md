# Brief commun des agents de refonte UI/UX

Lire d'abord, dans cet ordre : `AGENTS.md`, `CONTEXT.md`, `marketing/ressources/tenant/audit-ui/plan-refonte.md` (le plan complet : diagnostic, règles anti-slop, phases), puis ce brief. Le plan fait foi pour le contenu de chaque phase. Ce brief fixe les décisions, le périmètre et la méthode de travail.

## Décisions retenues (valeurs par défaut, l'utilisateur a demandé d'implémenter tout le plan)
1. **Taux de change** : champ optionnel `exchangeRate` (nombre, CDF pour 1 USD) sur le modèle `Annee`, modifiable dans le formulaire d'exercice ; si absent, repli sur la variable d'environnement `EXCHANGE` existante. Une seule fonction serveur `getExchangeRate(tenantId, anneeId?)` pour résoudre le taux. Ne jamais lire `process.env.EXCHANGE` directement ailleurs une fois la fonction livrée.
2. **Vocabulaire** : « Articles » partout (bouton « Nouvel article », titre « Articles »), « Points de vente », « Accueil », « Tableau de bord ». Mettre à jour `src/content/guide.ts` et les scripts `scripts/guide/*` qui cherchent ces libellés (sélecteurs tolérants).
3. **Conseiller IA** : retiré du menu ; la page `/advisor` reste atteignable par URL mais affiche « Bientôt disponible » sans bouton « Générer ». Ne pas supprimer le code d'actions existant.
4. **Menu** : 6 groupes (Aujourd'hui, Catalogue, Équipe, Clients, Argent, Bilan). **Aucune route n'est renommée ni fusionnée** : les cinq entrées Argent restent des pages distinctes, reliées par une barre d'onglets commune (composant unique) en haut de chaque page Argent. Sélecteur d'exercice dans l'en-tête à la place des sous-menus par année.
5. **Vendeur** : ne pas modifier les écrans réservés au vendeur (`commandes/[slug]`, `depenses/[slug]`, `stocks/[slug]` côté vendeur, caisse). Le menu et l'en-tête sont partagés : conserver intégralement le menu vendeur actuel et son comportement. Tout composant partagé doit rester rétrocompatible.

## Contraintes absolues (de `AGENTS.md`)
- Réutiliser TailAdmin et `src/icons` uniquement ; ni emoji, ni bibliothèque d'icônes ou de composants nouvelle, ni nouvelle dépendance.
- Ne pas renommer de routes, de modèles ni de fonctions existantes ; ne pas supprimer du code existant « parce qu'une autre approche semble meilleure ».
- Données initiales chargées côté serveur ; isolation multi-tenant inchangée ; jamais de `tenantId`, `storeId`, `userId`, `anneeId` pris du client sans recalcul serveur.
- Pas de données fictives dans les pages réelles.
- Ne pas toucher à `marketing/campagnes/**`, ni à Meta. Ne pas lancer le serveur de développement. Ne pas déployer.
- Pas de gradient décoratif, de verre dépoli, d'ombre épaisse, de cercle coloré autour des icônes, de texte promotionnel générique : voir les règles anti-slop du plan (section 4).

## Règles de conception à appliquer partout
- Texte porteur d'information : 14 px minimum ; 5 niveaux de taille au plus ; chiffres en `tabular-nums`.
- Cibles tactiles de 44 px minimum sur mobile ; une action principale par carte, le reste dans un menu ; suppression avec confirmation nommée.
- Tous les champs ont un libellé associé (`htmlFor`/`id` ou `aria-label`) ; tout bouton-icône a un `aria-label` ; focus visible.
- Français correct partout : accents, majuscules, « Accueil », pas d'anglicismes visibles.
- Un seul composant `Money` pour tout montant affiché (voir plan D1) ; plus aucun « FC » ou `toLocaleString` écrit à la main dans les pages concernées. Journal, Clôture, exports : devise d'origine de chaque ligne.
- Accent unique : Bleu `#124A99` ; Encre `#102B50` pour les titres ; vert = positif ou validé ; rouge = perte ou erreur.

## Méthode de travail
1. Lire les fichiers de la phase avant de modifier ; chercher un composant ou helper existant avant d'en créer.
2. Ne modifier que les fichiers de votre périmètre. Si un fichier hors périmètre doit changer, ne le modifiez pas : notez-le dans votre rapport (« demande au superviseur »).
3. **Ne lancez pas `pnpm build`** (plusieurs agents travaillent en même temps sur le même dossier) ; vérifiez avec `pnpm exec tsc --noEmit -p .` et `pnpm exec eslint <vos fichiers>`. Comparez les erreurs ESLint à celles d'avant sur les mêmes fichiers (`git stash` interdit ; utilisez `git show HEAD:<fichier>` si besoin) : aucune nouvelle erreur.
4. Commitez uniquement vos chemins (`git add <chemins>` puis `git commit`), message en français, avec les deux lignes d'attribution :
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` et `Claude-Session: https://claude.ai/code/session_01YRhESgwL9uXvaZ9jxrzuY4`. Ne poussez pas (`git push` interdit : le superviseur pousse). Ne touchez pas aux commits des autres.
5. Aucune vérification visuelle en local n'est possible (la base de données n'est pas joignable depuis ce bac à sable). Justifiez donc vos choix par le code et les mesures statiques, et listez dans le rapport ce qui doit être vu à l'écran après déploiement.
6. Rapport final (court) : fichiers modifiés, ce qui est fait par rapport à la phase, ce qui n'est pas fait et pourquoi, points à voir à l'écran, demandes au superviseur, état de `tsc` et `eslint`.
