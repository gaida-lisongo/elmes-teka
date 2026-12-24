/*
 * Textes de la page d'accueil « L'avenue » (.claude/skills/elmes-site).
 * Sources : ../strategies/connaissance-produit/{starter,business,premium}.md. Le code de src/ fait foi.
 * Les chapitres vont de 0 à 8. Les montants et les noms de démonstration sont dans DEMO.
 */
import { PLANS, PLAN_STORE_LIMITS } from "@/lib/payments/plans";

export interface Chapitre {
  numero: number;
  id: string;
  /** Nom court pour la barre de progression. */
  repere: string;
  titre: string;
  texte: string;
  /** Libellé du geste. Absent : le chapitre n'a pas de geste. */
  geste?: string;
  /** Message affiché après le geste (ou effet à annoncer s'il n'y en a pas). */
  retour?: string;
  /** Précision en petit, à garder visible. */
  note?: string;
  /** Texte alternatif de l'image fixe du chapitre. */
  alt: string;
}

export const HERO = {
  titre: "Voyez clair dans votre commerce.",
  // starter.md : Enregistrer une vente, Stock de la boutique, Dépenses à valider, Dollars et francs congolais.
  sousTitre: "Ventes, stock, dépenses : suivez votre boutique depuis votre téléphone, en dollars et en francs.",
  boutonPrincipal: { libelle: "Créer mon compte", href: "/signup" },
  boutonSecondaire: { libelle: "Commencer la visite", href: "#la-vente" },
  passerLaVisite: { libelle: "Passer la visite", href: "#packs" },
};

/**
 * Titres des sections de l'accueil. `coupe` : début du second ton du titre (doit se trouver dans le titre).
 * Les textes viennent de CHAPITRES, ETAPES, FAQ et APPEL_FINAL.
 */
export const SECTIONS = {
  suivi: {
    titre: "Votre vendeur note, vous suivez depuis votre téléphone.",
    coupe: "vous suivez",
    texte: "ELMES-TEKA est un outil de gestion pour les commerçants congolais.",
  },
  prix: { titre: "Un prix par an, pas chaque mois.", coupe: "pas chaque", texte: "Payez l'année par Mobile Money, en dollars ou en francs." },
  webinaires: {
    titre: "Posez vos questions à un webinaire.",
    coupe: "à un webinaire",
    sansDate: "La prochaine date sera affichée sur la page des webinaires.",
  },
};

export const CHAPITRES: Chapitre[] = [
  {
    numero: 0,
    id: "l-avenue",
    repere: "L'avenue",
    titre: "Voyez clair dans votre commerce.",
    // CONTEXT.md §1-2 ; starter.md : Comptes vendeurs, Tableau de bord.
    texte: "ELMES-TEKA est un outil de gestion pour les commerçants congolais. Votre vendeur note, vous suivez depuis votre téléphone.",
    geste: "Passer du jour à la nuit",
    retour: "Une boutique éclairée : une boutique que vous suivez.",
    alt: "Une avenue commerçante de Kinshasa en fin d'après-midi, avec ses boutiques, ses parasols et un taxi jaune.",
  },
  {
    numero: 1,
    id: "la-vente",
    repere: "La vente",
    titre: "Le vendeur valide, la facture est prête.",
    // starter.md : Enregistrer une vente (actions/workspace.actions.ts, createSale) ; Facture à imprimer.
    texte: "Votre vendeur choisit les articles et valide. La facture est prête à imprimer.",
    geste: "Valider la vente",
    retour: "Vente notée. Regardez le rayon.",
    note: "La vente se note avec un compte vendeur et le nom du client.",
    alt: "Dans une boutique d'alimentation, une vendeuse note une vente sur son téléphone.",
  },
  {
    numero: 2,
    id: "le-stock",
    repere: "Le stock",
    titre: "L'article vendu quitte aussi le stock.",
    // starter.md : Enregistrer une vente, Stock de la boutique, Ruptures et stocks faibles.
    texte: "L'article vendu sort du stock. Vous savez ce qui doit rester sur l'étagère.",
    retour: "Un article de moins dans le rayon.",
    note: "Comptez vos cartons : un écart se voit en comparant avec le téléphone.",
    alt: "Un rayon de boutique avec des sacs de riz et des casiers, dont un article vient de partir.",
  },
  {
    numero: 3,
    id: "le-telephone-du-patron",
    repere: "Le patron",
    titre: "Aucune dépense ne compte sans votre accord.",
    // starter.md : Dépenses à valider ; Cloche de notifications.
    texte: "Votre vendeur note une dépense. Elle compte seulement si vous l'approuvez, même quand vous êtes loin.",
    geste: "Approuver ou refuser",
    retour: "Votre réponse est enregistrée. Seules les dépenses approuvées comptent.",
    note: "Il faut internet. La demande apparaît dans l'application.",
    alt: "Le téléphone du patron affiche une dépense de transport à approuver ou à refuser.",
  },
  {
    numero: 4,
    id: "le-soir",
    repere: "Le soir",
    titre: "Au moment de fermer, le compte est déjà fait.",
    // starter.md : Tableau de bord ; Dollars et francs congolais.
    texte: "Les ventes du jour, les dépenses approuvées et ce qui reste, sur un seul écran.",
    geste: "Voir en dollars ou en francs",
    retour: "Deux devises, deux comptes. Rien n'est converti ni mélangé.",
    note: "« Reste » veut dire ventes moins dépenses approuvées. Ce n'est pas votre bénéfice.",
    alt: "La boutique ferme à la tombée du jour et le bilan de la journée s'affiche.",
  },
  {
    numero: 5,
    id: "plusieurs-boutiques",
    repere: "Vos boutiques",
    titre: `Jusqu'à ${PLAN_STORE_LIMITS.BUSINESS} boutiques dans le même téléphone.`,
    // business.md : Jusqu'à 5 boutiques ; Comparer ses boutiques. plans.ts : PLAN_STORE_LIMITS.
    texte: `Avec ${PLANS.BUSINESS.name}, suivez jusqu'à ${PLAN_STORE_LIMITS.BUSINESS} boutiques depuis le même compte et comparez leurs ventes.`,
    geste: "Toucher une boutique",
    retour: "Vous voyez ses ventes à part.",
    alt: "Vue du ciel de l'avenue le soir, avec plusieurs enseignes éclairées.",
  },
  {
    numero: 6,
    id: "le-dossier",
    repere: "Le dossier",
    titre: "Les ventes notées préparent votre dossier.",
    // business.md : Dossier calculé comme en microfinance ; Dossier PDF. lib/credit/.
    texte: `Avec ${PLANS.BUSINESS.name}, préparez un dossier de financement à partir de vos ventes. L'institution financière décide seule.`,
    note: "Il faut au moins trois mois complets de ventes, les coûts d'achat et les dépenses de la maison.",
    alt: "Des tickets de vente se rassemblent en un dossier posé sur un comptoir.",
  },
  {
    numero: 7,
    id: "le-conseiller",
    repere: "Le Conseiller",
    titre: "Le soir, demandez au Conseiller.",
    // premium.md : Conseiller ; lib/advisor/ ; app/(admin)/layout.tsx (menu /advisor).
    texte: `Avec ${PLANS.PREMIUM.name}, le Conseiller lit vos chiffres et propose quoi faire cette semaine.`,
    geste: "Choisir une question",
    retour: "Voici un exemple de réponse.",
    note: "Il fonctionne avec des crédits et a besoin d'internet. Il peut se tromper : vous décidez.",
    alt: "La nuit, une seule fenêtre reste allumée : le patron consulte le Conseiller.",
  },
  {
    numero: 8,
    id: "votre-enseigne",
    repere: "Votre enseigne",
    titre: "La prochaine enseigne porte votre nom.",
    texte: "Écrivez le nom de votre boutique. Puis créez votre compte pour commencer.",
    geste: "Allumer mon enseigne",
    retour: "Votre enseigne est allumée.",
    note: "Ce nom reste sur cette page. Il n'est ni enregistré ni envoyé.",
    alt: "Une boutique éteinte attend son enseigne au bout de l'avenue.",
  },
];

export const CHAMP_ENSEIGNE = { libelle: "Nom de votre boutique", exemple: "Boutique La Grâce", longueurMax: 30 };

/** Données de démonstration. La mention doit rester visible à côté de chaque écran simulé. */
export const DEMO = {
  mention: "exemple",
  boutiques: [
    // Boutique du parcours : ses chiffres du jour sont dans `soir`.
    { nom: "Alimentation La Grâce", activite: "Alimentation", ventes: 0, montantCdf: 0, vendeurs: 1 },
    { nom: "Pagnes Maman Sifa", activite: "Pagnes", ventes: 6, montantCdf: 390000, vendeurs: 2 },
    { nom: "Pharmacie du Coin", activite: "Pharmacie", ventes: 14, montantCdf: 322000, vendeurs: 1 },
    { nom: "Phone Service Mokili", activite: "Téléphonie", ventes: 3, montantCdf: 215000, vendeurs: 1 },
    { nom: "Quincaillerie Bon Berger", activite: "Quincaillerie", ventes: 0, montantCdf: 0, vendeurs: 0 },
  ],
  vente: {
    // La vente racontée est celle du premier article, en francs.
    reference: "CMD-EXEMPLE",
    heure: "16:40",
    client: "Client : Mme Nzuzi",
    articles: [
      { nom: "Sac de riz 25 kg", code: "RIZ-25", prixCdf: 75000, prixUsd: 26, stock: 12 },
      { nom: "Bidon d'huile 5 L", code: "HUI-05", prixCdf: 32000, prixUsd: 11, stock: 8 },
      { nom: "Carton de savon", code: "SAV-01", prixCdf: 45000, prixUsd: 16, stock: 5 },
    ],
  },
  depense: { reference: "DEP-EXEMPLE", motif: "Transport de la marchandise", montantCdf: 15000, vendeur: "Vendeuse : Ruth" },
  // Chaque devise est un compte séparé : ces montants ne sont pas des conversions.
  // Le soir contient déjà la vente et la dépense ci-dessus. Les nombres comptent les deux devises, comme l'application.
  soir: {
    nombreVentes: 9,
    nombreDepenses: 4,
    cdf: { ventes: 485000, depenses: 60000, reste: 425000 },
    usd: { ventes: 210, depenses: 25, reste: 185 },
  },
  // Six mois complets. Novembre se termine par la journée ci-dessus.
  mois: {
    noms: ["Juin", "Juil", "Août", "Sep", "Oct", "Nov"],
    usd: [1750, 1820, 1900, 1980, 2060, 2120],
    cdf: [5800000, 5916000, 6090000, 6264000, 6380000, 6554000],
  },
  // Montants par mois en francs. partAchats : part du coût d'achat dans les ventes. interet : par mois.
  financement: { tauxChange: 2900, partAchats: 0.73, charges: 1103000, menage: 686400, mois: 6, interet: 0.055 },
  // Suite du parcours « Comment ça marche » : la même boutique, de l'inscription à la clôture.
  parcours: {
    patron: "Grâce",
    annee: 2026,
    // Charges de l'exercice : 6 mois x financement.charges, une fois les dollars comptés au taux ci-dessus.
    exercice: { nombreVentes: 1248, nombreDepenses: 214, chargesUsd: 480 },
    capital: 5000000,
    // Avant l'approvisionnement, il reste 4 sacs de riz : 4 + 8 = 12, le stock de `vente`.
    approvisionnement: { reference: "STK-EXEMPLE", quantite: 8, motif: "Le riz part vite cette semaine." },
    clients: [
      // Classés par montant. Mme Nzuzi : sa vente ci-dessus est comptée.
      { nom: "Mme Nzuzi", commandes: 14, montantCdf: 1050000 },
      { nom: "Papa Didier", commandes: 11, montantCdf: 820000 },
      { nom: "Maman Béa", commandes: 6, montantCdf: 410000 },
    ],
    promotion: { nom: "Fidélité 10 achats", code: "FIDELE10", reduction: 5, seuil: 10, credits: 30 },
    liquidites: [
      { libelle: "Versement en banque", montantCdf: -1200000, date: "28 nov. 2026" },
      { libelle: "Retrait à la banque", montantCdf: 1800000, date: "24 nov. 2026" },
    ],
    creance: { client: "Maman Béa", reference: "CRE-EXEMPLE", montantCdf: 120000, echeance: "15 déc. 2026" },
    dette: { fournisseur: "Dépôt Bon Prix", motif: "Livraison de riz", montantCdf: 350000, echeance: "20 déc. 2026" },
    retrait: 300000,
    bien: { nom: "Congélateur", categorie: "Matériel", montantCdf: 1200000, annees: 5, date: "2026-06-01" },
    // Règles de lib/payments/pricing.ts (module serveur, non importable ici).
    parrainage: { code: "GRACE-EXEMPLE", inscrits: 3, payants: 2, palier: 5, parPalier: 5, max: 50, filleul: 10, promo: "PROMO-EXEMPLE" },
  },
  conseiller: [
    // Questions reprises de premium.md (rôles Marketing, Financier, Commercial). Réponses d'illustration.
    {
      question: "Quels clients dois-je relancer cette semaine, et avec quel message ?",
      reponse: "Maman Béa n'est pas revenue depuis deux mois. Message proposé : «\u00a0Bonjour, le riz est arrivé. Passez nous voir.\u00a0»",
    },
    {
      question: "Que dois-je compléter pour renforcer mon dossier ?",
      reponse: "Ajoutez les dépenses de la maison et les coûts d'achat de vos articles.",
    },
    {
      question: "Quel est mon plan d'action de la semaine ?",
      reponse: "Commandez du savon avant vendredi : il en reste 5 cartons.",
    },
  ],
};

export const ETAPES = {
  titre: "Ouvrir votre compte, du nom à la première vente",
  liste: [
    // guide.ts : creer-son-compte.
    { titre: "Créez votre compte", texte: "Votre nom, votre téléphone, votre e-mail et votre activité. Le RCCM est facultatif." },
    // starter.md : Exercices et clôture.
    { titre: "Ouvrez votre exercice", texte: "Choisissez votre pack et payez l'année par Mobile Money, en dollars ou en francs." },
    // starter.md : Point de vente, Catalogue d'articles, Stock, Comptes vendeurs.
    { titre: "Préparez votre boutique", texte: "Ajoutez vos articles, vos prix, votre stock et le compte de votre vendeur." },
    // starter.md : Enregistrer une vente, Tableau de bord.
    { titre: "Vendez et suivez", texte: "Votre vendeur note les ventes. Vous les voyez sur votre téléphone." },
  ],
  lien: { libelle: "Voir comment ça marche", href: "/guide" },
};

export const FAQ = {
  titre: "Vos questions",
  liste: [
    // starter.md : Tableau de bord (limites).
    { q: "Faut-il internet ?", a: "Oui. ELMES-TEKA a besoin d'internet pour noter et pour afficher vos chiffres." },
    { q: "Combien ça coûte ?", a: `${PLANS.STARTER.name} : ${PLANS.STARTER.annualUsd} USD. ${PLANS.BUSINESS.name} : ${PLANS.BUSINESS.annualUsd} USD. ${PLANS.PREMIUM.name} : ${PLANS.PREMIUM.annualUsd} USD. Ces prix sont par an.` },
    // plans.ts : upgradePrice.
    { q: "Puis-je changer de pack plus tard ?", a: "Oui. Pour passer à un pack supérieur en cours d'année, vous payez la différence pour le temps qui reste." },
    // starter.md : Enregistrer une vente (requireSubscribedSalerSession).
    { q: "Je vends moi-même. Est-ce possible ?", a: "Oui, avec un compte vendeur en plus de votre compte patron. La vente se note depuis le compte vendeur." },
    { q: "Mon vendeur peut-il effacer une vente ?", a: "Non. Il demande l'annulation avec un motif. Vous acceptez ou vous refusez." },
    // starter.md : Dollars et francs congolais.
    { q: "Puis-je travailler en francs et en dollars ?", a: "Oui. Les deux comptes restent séparés, sans conversion." },
    // starter.md : « une vente jamais saisie ne se voit qu'en comptant le stock ».
    { q: "Et si une vente n'est pas notée ?", a: "L'application ne la voit pas. Comptez votre stock et comparez avec le téléphone." },
    // business.md : Dossier de financement (limites).
    { q: "ELMES-TEKA donne-t-il un crédit ?", a: "Non. Il prépare un dossier avec ce que vous notez. L'institution financière décide." },
  ],
};

export const APPEL_FINAL = {
  titre: "Voyez clair dès vos prochaines ventes.",
  texte: "Créez votre compte, ou venez d'abord poser vos questions à un webinaire.",
  boutonPrincipal: { libelle: "Créer mon compte", href: "/signup" },
  boutonSecondaire: { libelle: "Voir les webinaires", href: "/evenements" },
};
