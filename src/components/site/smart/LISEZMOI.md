# Kit « Smart » du site public

Style et règles : `docs/briefs-site/brief-smart-2026-12-24.md` (dossier du projet). Classes et variables : `src/app/(marketing)/site.css`, préfixe `st-`. L'accueil (`src/components/site/accueil/`) montre chaque composant en situation.

Le layout pose déjà le menu, le pied de page, la promotion et `Mouvement`. Une page est un composant serveur qui enchaîne des `Section`.

## Structure

| Composant | Props | Rôle |
|---|---|---|
| `../Section` | `fond` : `blanc`, `clair`, `nuit` ; attributs de `<section>` | Bande pleine largeur, marges communes |
| `../Titre` | `niveau` 1 à 3, `coupe`, `geant`, `chapeau`, `id` | Titre sur deux tons : `coupe` est le début du second ton |
| `../Bouton` | `variante` : `principal`, `nuit`, `secondaire`, `lien` ; `compact` ; `href` ou `onClick` | Pilule. Dans une section nuit, `nuit` devient blanche toute seule |
| classe `st-tete` | deux enfants | Titre à gauche, texte et bouton à droite |
| classes `st-texte`, `st-note` | | Texte courant ; précision en gris lisible |
| classes `st-carte`, `st-carte--nuit` | | Carte claire ou sombre |

```tsx
<Section fond="nuit" aria-labelledby="t-suivi">
  <Apparait className="st-tete">
    <Titre id="t-suivi" coupe="vous suivez">Votre vendeur note, vous suivez depuis votre téléphone.</Titre>
    <div>
      <p className="st-texte">…</p>
      <Bouton variante="nuit" href="/guide">Voir comment ça marche</Bouton>
    </div>
  </Apparait>
</Section>
```

## Photos

| Composant | Props | Rôle |
|---|---|---|
| `CartePhoto` | `photo {src, alt, cadrage, zoom}`, `icone`, `titre`, `children`, `id`, `sizes` | Haute carte, pastille orange, texte en bas (titre en h3) |
| `CadreTrois` | trois `CartePhoto` | Cadre arrondi, dans une section nuit |
| `PanneauDecale` | `intro`, `libelle`, `children` (des `VuePhoto`) | Texte à gauche, panneau nuit d'où dépassent les photos |
| `VuePhoto` | `photo`, `large` (4:3, sinon 3:4), `children` (légende) | Une vue du panneau |
| `Defilement` | `libelle`, `children` | Le carrousel seul : doigt, flèches, clavier, compteur |

```tsx
<PanneauDecale libelle="Vos boutiques" intro={<Titre coupe="dans le">Vos boutiques dans le même téléphone.</Titre>}>
  <VuePhoto large photo={{ src: "/images/smart/pagnes.webp", alt: "Une boutique de pagnes." }}>Pagnes</VuePhoto>
</PanneauDecale>
```

`cadrage` est un `object-position`. `zoom` remonte un visage que le texte couvrirait.

## Chiffres

| Composant | Props | Rôle |
|---|---|---|
| `CarteDonnee` | `titre`, `mention`, `nuit`, `children` | Cadre commun |
| `CarteCourbe` | `valeur`, `points`, `noms`, `debut`, `fin` | Courbe avec ses deux valeurs de bout |
| `CarteAnneau` | `part` (0 à 1), `children` | Anneau et pourcentage |
| `Bascule` | `libelle`, `choix`, `valeur`, `onChange` | Choix court (client) |
| `Exemple` | | La mention « exemple », obligatoire à côté d'un chiffre de `DEMO` |

```tsx
<CarteAnneau titre="Ce qui reste ce soir" mention={<Exemple />} nuit part={0.88}>
  <p className="st-donnee-valeur"><Money amount={425000} currency="CDF" /></p>
</CarteAnneau>
```

## Animations

- `Apparait` (`retard`, `className`, `id`) : le bloc apparaît une fois, à son entrée à l'écran. Une courbe ou un anneau placé dedans se trace en même temps.
- `Echange` (`cle`) : le nouveau contenu glisse en place quand `cle` change. Mettre `aria-live` sur le parent.
- Classe `st-entree` (`--retard`) : petite glissade en CSS pour le haut de page, visible au chargement. Ne pas y mettre `Apparait`.
- `usePret()` : vrai quand `motion` est chargé. Pour une autre animation, écrire `initial={pret ? {…} : false}`.
- Importer `* as m from "motion/react-m"`, jamais `motion.*` : `LazyMotion` est en mode strict.

```tsx
<Apparait retard={0.1}><p>…</p></Apparait>
```

## À faire

- Un seul bouton `principal` (orange) par écran ; les autres en `nuit` ou `lien`.
- Varier la composition d'une section à l'autre. Un seul h1 par page.
- Donner les textes aux composants client par des props : importer `content/site/*` dans un composant client alourdit la page.
- Mettre le CSS propre à une page à côté de ses composants, avec son préfixe.

## À ne pas faire

- Ajouter un `loading.tsx` ou un `<Suspense>` autour du contenu : sans JavaScript, la page resterait sur l'écran d'attente.
- Écrire `opacity: 0` dans le HTML du serveur, animer en boucle, animer `width`, `height`, `top` ou `filter`.
- Utiliser `--st-ton` ou `--st-lumiere` pour du petit texte sur fond clair (contraste trop faible) : prendre `--st-discret`.
- Importer `EcranVente`, `EcranPatron` ou `useEcran` (GSAP), le dossier `avenue` ou `LogoAnime`.
- Utiliser `--st-bois`, `--st-creme`, `--st-police-main` : ils partent avec l'ancienne page `/packs`.
