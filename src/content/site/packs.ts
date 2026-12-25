/*
 * Textes de la page Packs. Prix et noms : src/lib/payments/plans.ts.
 * Le tableau comparatif reste dans src/lib/marketing/pack-comparison.ts.
 * Fiches : ../strategies/connaissance-produit/.
 */
import { APPEL_FINAL, ETAPES, FAQ } from "@/content/site/accueil";
import { PLANS, PLAN_STORE_LIMITS, type Plan } from "@/lib/payments/plans";

export const PACKS_INTRO = {
  titre: "Choisissez le pack de votre commerce",
  coupe: "de votre",
  texte: "Un prix par an. Vous payez quand vous ouvrez votre exercice, c'est-à-dire votre année de gestion.",
};

export interface PackTexte {
  plan: Plan;
  prix: string;
  accroche: string;
  pour: string;
  points: string[];
  bouton: { libelle: string; href: string };
}

const pack = (plan: Plan, texte: Omit<PackTexte, "plan" | "prix" | "bouton">): PackTexte => ({
  plan,
  prix: `${PLANS[plan].annualUsd} USD par an`,
  bouton: { libelle: `Choisir ${PLANS[plan].name}`, href: `/signup?plan=${plan}` },
  ...texte,
});

export const PACKS: PackTexte[] = [
  // starter.md : Enregistrer une vente, Dépenses à valider, Créances, Dettes, Tableau de bord.
  pack("STARTER", {
    accroche: "Tenez votre boutique, même de loin.",
    pour: "Vous avez une boutique.",
    points: ["Ventes, factures et stock", "Dépenses et annulations avec votre accord", "Ceux qui vous doivent et ceux que vous devez"],
  }),
  // business.md : Jusqu'à 5 boutiques, Analyses, Exports Excel, Dossier de financement.
  pack("BUSINESS", {
    accroche: "Ouvrez d'autres boutiques sans perdre le fil.",
    pour: `Vous avez jusqu'à ${PLAN_STORE_LIMITS.BUSINESS} boutiques, ou vous préparez un financement.`,
    points: [`Tout ${PLANS.STARTER.name}`, "Analyses et exports Excel", "Dossier de financement"],
  }),
  // premium.md : Boutiques illimitées, Le Conseiller.
  pack("PREMIUM", {
    accroche: "Demandez conseil à partir de vos chiffres.",
    pour: `Vous voulez des conseils, ou vous avez plus de ${PLAN_STORE_LIMITS.BUSINESS} boutiques.`,
    points: [`Tout ${PLANS.BUSINESS.name}`, "Boutiques illimitées", "Le Conseiller, avec des crédits à l'activation"],
  }),
];

export interface Reponse {
  libelle: string;
  /** Pack le moins cher qui couvre cette réponse. */
  pack: Plan;
}

export interface Question {
  id: "boutiques" | "financement" | "conseils";
  question: string;
  reponses: Reponse[];
}

export const AIDE_AU_CHOIX = {
  titre: "Trois questions pour choisir",
  coupe: "pour choisir",
  attente: "Répondez aux trois questions\u00a0: votre pack s'affiche ici.",
  questions: [
    {
      id: "boutiques",
      question: "Combien de boutiques avez-vous ?",
      reponses: [
        { libelle: "Une seule", pack: "STARTER" },
        { libelle: `De 2 à ${PLAN_STORE_LIMITS.BUSINESS}`, pack: "BUSINESS" },
        { libelle: `Plus de ${PLAN_STORE_LIMITS.BUSINESS}`, pack: "PREMIUM" },
      ],
    },
    {
      id: "financement",
      question: "Voulez-vous préparer un dossier de financement ?",
      reponses: [
        { libelle: "Oui", pack: "BUSINESS" },
        { libelle: "Non, pas maintenant", pack: "STARTER" },
      ],
    },
    {
      id: "conseils",
      question: "Voulez-vous des conseils à partir de vos chiffres ?",
      reponses: [
        { libelle: "Oui", pack: "PREMIUM" },
        { libelle: "Non", pack: "STARTER" },
      ],
    },
  ] satisfies Question[],
  /** Le résultat est le pack le plus élevé parmi les trois réponses. */
  resultats: {
    STARTER: { titre: `${PLANS.STARTER.name} vous suffit`, texte: "Vous notez vos ventes, votre stock et vos dépenses pour une boutique." },
    BUSINESS: { titre: `Prenez ${PLANS.BUSINESS.name}`, texte: "Vous avez les analyses, le dossier de financement et la place pour d'autres boutiques." },
    PREMIUM: { titre: `Prenez ${PLANS.PREMIUM.name}`, texte: "Vous avez tout, avec le Conseiller et les boutiques sans limite." },
  } satisfies Record<Plan, { titre: string; texte: string }>,
  recommencer: "Recommencer",
};

export const PACKS_NOTES: string[] = [
  // starter.md : Promotions et SMS.
  "Les SMS envoyés à vos clients se paient en plus du pack.",
  // business.md : Dossier de financement.
  "Le dossier de financement prépare votre demande. L'institution financière décide seule.",
  // premium.md ; lib/payments/flexpay-results.ts (crédits posés à l'activation, recharge).
  "Le Conseiller utilise des crédits. Vous pouvez en racheter.",
  // plans.ts : upgradePrice.
  "Si vous passez à un pack supérieur en cours d'année, vous payez la différence pour le temps qui reste.",
  "Il faut internet pour utiliser ELMES-TEKA.",
];

export const COMPARER = {
  titre: "Comparer les packs",
  coupe: "les packs",
  texte: "Repérez ce dont votre commerce a besoin, puis choisissez le pack qui le contient.",
};

/* Réponses reprises de textes déjà publiés (accueil.ts et ancienne section des prix). */
export const QUESTIONS_PRIX = {
  titre: "Questions sur les prix",
  coupe: "sur les prix",
  aSavoir: "À savoir",
  liste: [
    {
      q: "Qu'est-ce qu'un exercice ?",
      a: "Un exercice est votre année de gestion : vous choisissez le mois de début, et il dure 12 mois. Le prix se paie une fois par exercice, pas chaque mois.",
    },
    { q: "Comment payer ?", a: ETAPES.liste[1].texte },
    {
      q: "Et si j'ai un code promo ?",
      a: "Les codes promo et les avantages de parrainage s'appliquent à l'activation de votre exercice.",
    },
    ...FAQ.liste.filter((item) => item.q === "Puis-je changer de pack plus tard ?"),
  ],
};

export const PACKS_FIN = { ...APPEL_FINAL, coupe: "dès" };
