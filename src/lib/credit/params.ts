/*
 * Paramètres du moteur d'analyse de crédit d'ELMES-TEKA.
 *
 * Méthode inspirée d'un modèle réel d'IMF (« SMICO »). TOUS les seuils, pourcentages et décotes
 * ci-dessous sont des valeurs par défaut « à valider avec le partenaire financier » : une IMF
 * pourra les régler plus tard en passant un `Partial<CreditParams>` à `buildCreditDossier`.
 *
 * Fichier sans dépendance : importable côté client comme côté serveur.
 */

export type AssetCategory = "MOBILIER" | "MATERIEL" | "VEHICULE" | "IMMEUBLE" | "AUTRE";
export type RepaymentMode = "D" | "C"; // D = dégressif (annuité constante), C = intérêt constant (flat)

export interface CreditParams {
  /** Part du revenu disponible consacrée au remboursement (SMICO : 50 %). À valider avec le partenaire. */
  capacityRate: number;
  /** Imprévus sociaux ajoutés aux charges du ménage (SMICO : 10 %). À valider avec le partenaire. */
  householdUnforeseenRate: number;
  /** Mois complets d'historique minimum pour proposer un montant. À valider avec le partenaire. */
  minMonthsHistory: number;
  /** Nombre de mois complets analysés (les plus récents). */
  historyWindowMonths: number;
  /** Écart maximal entre moyenne 3 mois et moyenne globale avant d'avertir que le CA est volatil (±10 %). */
  concordanceTolerance: number;
  /** Part minimale du CA couverte par un coût d'achat connu pour utiliser le CMV par produit. */
  minUnitCostCoverage: number;
  /** Taux de couverture exigé : valeur des garanties / montant du crédit (150 %). À valider avec le partenaire. */
  collateralCoverage: number;
  /** Une SEULE table de décotes, utilisée pour toutes les garanties (le bilan, lui, est en valeur nette). */
  haircuts: {
    assets: Record<AssetCategory, number>;
    /** Stock de marchandises. */
    stock: number;
    /** Liquidités de l'activité (nécessaires à l'exploitation, donc décotées). */
    cash: number;
    /** Épargne déclarée, bloquée en garantie. */
    savings: number;
    /** Biens du ménage déclarés. */
    householdGoods: number;
    /** Bien immeuble déclaré. */
    realEstate: number;
    /** Engagement d'un co-débiteur (valeur de l'engagement déclaré). */
    coDebtor: number;
    /** Dépôt de garantie chez le bailleur : non saisissable, compté 0 (« peu mobilisable »). */
    rentalDeposit: number;
  };
  /** Dettes échéant dans ce nombre de mois = court terme ; sans échéance = court terme (prudence). */
  shortTermMonths: number;
  /** Seuils des ratios (valeurs en fraction : 1 = 100 %). À valider avec le partenaire. */
  thresholds: {
    liquidityMin: number; // actif circulant / dettes CT > 100 %
    independenceMin: number; // fonds propres / total > 50 %
    solvencyMin: number; // fonds propres / (dettes + crédit) >= 100 %
    stockRotationMaxDays: number; // rotation du stock, en jours
    grossMarginMin: number; // marge brute
    netMarginMin: number; // marge nette d'exploitation
  };
  /** Conditions par défaut du crédit simulé. */
  loan: {
    durationMonths: number;
    /** Taux d'intérêt MENSUEL (SMICO : 5,5 %). */
    monthlyRate: number;
    mode: RepaymentMode;
    /** Frais de dossier, en % du montant, prélevés au décaissement. */
    feeRate: number;
    /** Frais de dossier fixes (devise d'analyse). */
    feeFixed: number;
  };
}

export const DEFAULT_CREDIT_PARAMS: CreditParams = {
  capacityRate: 0.5,
  householdUnforeseenRate: 0.1,
  minMonthsHistory: 3,
  historyWindowMonths: 12,
  concordanceTolerance: 0.1,
  minUnitCostCoverage: 0.5,
  collateralCoverage: 1.5,
  haircuts: {
    assets: { MOBILIER: 0.5, MATERIEL: 0.6, VEHICULE: 0.7, IMMEUBLE: 0.7, AUTRE: 0.5 },
    stock: 0.5,
    cash: 0.5,
    savings: 1,
    householdGoods: 0.5,
    realEstate: 0.7,
    coDebtor: 0.5,
    rentalDeposit: 0,
  },
  shortTermMonths: 12,
  thresholds: {
    liquidityMin: 1,
    independenceMin: 0.5,
    solvencyMin: 1,
    stockRotationMaxDays: 60,
    grossMarginMin: 0.2,
    netMarginMin: 0.05,
  },
  loan: { durationMonths: 6, monthlyRate: 0.055, mode: "D", feeRate: 0, feeFixed: 0 },
};

/** Fusionne des réglages partiels avec les valeurs par défaut (copie profonde, sans mutation). */
export function resolveCreditParams(overrides?: DeepPartial<CreditParams>): CreditParams {
  const d = DEFAULT_CREDIT_PARAMS;
  const o = overrides ?? {};
  return {
    ...d,
    ...(o as Partial<CreditParams>),
    haircuts: {
      ...d.haircuts,
      ...(o.haircuts ?? {}),
      assets: { ...d.haircuts.assets, ...(o.haircuts?.assets ?? {}) },
    } as CreditParams["haircuts"],
    thresholds: { ...d.thresholds, ...(o.thresholds ?? {}) } as CreditParams["thresholds"],
    loan: { ...d.loan, ...(o.loan ?? {}) } as CreditParams["loan"],
  };
}

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };
