/**
 * Comparatif public des packs : une fonctionnalité = une ligne (Starter 23, Business 36, Premium 38).
 * Référence produit : strategies/connaissance-produit/cumul-par-pack.md.
 * Les prix et les noms restent dans PLANS (src/lib/payments/plans.ts).
 */
import { PLAN_STORE_LIMITS, type Plan } from "@/lib/payments/plans";

export const COMPARISON_PLANS: readonly Plan[] = ["STARTER", "BUSINESS", "PREMIUM"];

export type ComparisonFeature = {
  label: string;
  /** Premier pack qui inclut la fonctionnalité (les packs supérieurs l'incluent aussi). */
  from: Plan;
  /** Valeur écrite à la place de la coche ou du tiret. N'entre pas dans le décompte. */
  values?: Readonly<Record<Plan, string>>;
  note?: string;
};

export type ComparisonGroup = { id: string; title: string; features: readonly ComparisonFeature[] };

const storeValue = (plan: Plan) => {
  const limit = PLAN_STORE_LIMITS[plan];
  if (limit === null) return "Illimité";
  return limit === 1 ? "1 boutique" : String(limit);
};

const starter = (label: string, note?: string): ComparisonFeature => ({ label, from: "STARTER", note });
const business = (label: string, note?: string): ComparisonFeature => ({ label, from: "BUSINESS", note });
const premium = (label: string, note?: string): ComparisonFeature => ({ label, from: "PREMIUM", note });

export const COMPARISON_NOTES = {
  sms: "Les SMS envoyés aux clients sont payants en plus du pack.",
  financement:
    "ELMES-TEKA prépare votre dossier à partir de ce que vous enregistrez. L'institution financière reste seule à décider d'un crédit.",
  conseiller:
    "Le Conseiller fonctionne avec des crédits : 100 sont ajoutés à l'activation de l'exercice Premium, et vous pouvez en racheter.",
} as const;

export type ComparisonNote = keyof typeof COMPARISON_NOTES;

export const COMPARISON_GROUPS: readonly ComparisonGroup[] = [
  {
    id: "vendre",
    title: "Vendre",
    features: [
      starter("Enregistrer une vente"),
      starter("Facture à imprimer"),
      starter("Annuler une vente avec l'accord du patron"),
      starter("Dollars et francs congolais"),
    ],
  },
  {
    id: "stock",
    title: "Stock",
    features: [
      starter("Catalogue d'articles"),
      starter("Stock de la boutique"),
      starter("Ruptures et stocks faibles"),
      starter("Demande d'approvisionnement"),
    ],
  },
  {
    id: "argent",
    title: "Argent",
    features: [
      starter("Dépenses validées par le patron"),
      starter("Entrées et sorties d'argent"),
      starter("Ceux qui me doivent (créances)"),
      starter("Ceux à qui je dois (dettes)"),
      starter("Apports et retraits du patron"),
      starter("Biens durables : matériel, meubles"),
    ],
  },
  {
    id: "clients",
    title: "Clients",
    features: [
      starter("Fichier et classement des clients"),
      starter("Promotions proposées et envoi par SMS", "sms"),
      business("Clients à relancer et groupes de clients"),
    ],
  },
  {
    id: "equipe",
    title: "Équipe et boutiques",
    features: [
      starter("Comptes vendeurs"),
      starter("Point de vente et capital de départ"),
      {
        label: "Nombre de boutiques",
        from: "BUSINESS",
        values: { STARTER: storeValue("STARTER"), BUSINESS: storeValue("BUSINESS"), PREMIUM: storeValue("PREMIUM") },
      },
      business("Comparer ses boutiques"),
      premium("Boutiques illimitées"),
    ],
  },
  {
    id: "pilotage",
    title: "Pilotage",
    features: [
      starter("Tableau de bord"),
      starter("Cloche de notifications"),
      starter("Journal des opérations"),
      starter("Exercices et clôture"),
      business("Note de santé de l'activité"),
      business("Meilleurs produits et vente prévue"),
      business("Points d'attention"),
    ],
  },
  {
    id: "exports",
    title: "Exports",
    features: [business("Journal de l'exercice en Excel"), business("Ventes d'un article en Excel")],
  },
  {
    id: "financement",
    title: "Financement",
    features: [
      business("Dossier calculé comme en microfinance", "financement"),
      business("Dépenses du ménage prises en compte"),
      business("Garanties et simulateur de crédit"),
      business("Dossier PDF au format d'une institution"),
      business("Partage avec un partenaire, avec votre accord"),
    ],
  },
  {
    id: "conseiller",
    title: "Conseiller",
    features: [premium("Le Conseiller : priorités, questions et brouillon de dossier", "conseiller")],
  },
  {
    id: "compte",
    title: "Compte",
    features: [starter("Démarrage guidé, profil, parrainage et aide")],
  },
];

export function isIncluded(feature: ComparisonFeature, plan: Plan): boolean {
  return COMPARISON_PLANS.indexOf(plan) >= COMPARISON_PLANS.indexOf(feature.from);
}

export function countIncluded(plan: Plan, features: readonly ComparisonFeature[] = COMPARISON_GROUPS.flatMap((group) => group.features)): number {
  return features.filter((feature) => isIncluded(feature, plan)).length;
}
