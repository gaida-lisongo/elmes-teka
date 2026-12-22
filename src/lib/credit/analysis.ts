/*
 * Moteur d'analyse de crédit d'ELMES-TEKA — FONCTIONS PURES (aucun Mongoose, aucun accès base).
 * Importable côté client comme côté serveur. Le chargeur serveur est dans `./load.ts`.
 *
 * Méthode : celle d'une IMF réelle (« SMICO »), traduite pour des données réelles :
 * CA retenu prudent → CMV → charges → revenu net d'exploitation → ménage → capacité de
 * remboursement → bilan → ratios → simulation → montant recommandé → garanties.
 *
 * Monnaie d'analyse UNIQUE : exception assumée à la règle « jamais USD + CDF ». Le chargeur
 * convertit avec le taux saisi `usdCdfRate` (CDF pour 1 USD), rappelé dans le résultat.
 *
 * Erreurs du modèle du partenaire, volontairement NON reproduites :
 * - double comptage : « autres revenus » = uniquement hors activité analysée (une entrée
 *   marquée `fromAnalyzedActivity` est ignorée et signalée) ;
 * - « profitabilité nette » = marge brute : ici marge brute et marge nette sont deux ratios distincts ;
 * - dettes jamais ignorées : toujours comptées, ratio `null` signalé s'il est indéfini ;
 * - une SEULE table de décotes (CreditParams.haircuts) ;
 * - dépôt chez le bailleur : exclu des garanties saisissables (« peu mobilisable »).
 */

import { roundMoney } from "@/lib/business/rules";
import { resolveCreditParams, type AssetCategory, type CreditParams, type DeepPartial, type RepaymentMode } from "./params";

/* ── Types d'entrée ──────────────────────────────────────────────────── */

export type AnalysisCurrency = "USD" | "CDF";

/** month = "YYYY-MM" (heure de Kinshasa). */
export interface MonthAmount { month: string; amount: number }
export interface MonthCategoryAmount { month: string; category: string; amount: number }

export interface ProductSaleInput {
  productId: string;
  designation: string;
  /** CA net du produit sur la fenêtre d'analyse. */
  revenue: number;
  /** Prix de vente unitaire réalisé (ou prix catalogue). */
  unitPrice: number;
  /** Coût d'achat unitaire, s'il existe (sinon null). */
  unitCost: number | null;
}

export interface HouseholdInput {
  rent?: number; food?: number; education?: number; utilities?: number; clothing?: number;
  communication?: number; transport?: number; sharing?: number; domestics?: number; other?: number;
  /** Revenus du foyer HORS activité analysée (ex. salaire du conjoint). */
  otherIncome?: Array<{ label: string; amount: number; fromAnalyzedActivity?: boolean }>;
}

export interface StockLineInput {
  productId: string; designation: string; qte: number;
  unitCost: number | null; unitPrice: number;
}
export interface FixedAssetInput {
  designation: string; category: AssetCategory | string; purchaseValue: number; netValue: number;
}
export interface DebtInput { label: string; amount: number; dueDate: string | null }

export interface DeclaredGuarantees {
  savings?: number; householdGoods?: number; realEstate?: number; coDebtor?: number;
  rentalDeposit?: number; coDebtorLabel?: string;
}

export interface LoanRequest {
  requestedAmount?: number | null;
  durationMonths?: number; monthlyRate?: number; mode?: RepaymentMode;
  feeRate?: number; feeFixed?: number;
}

export interface CreditInput {
  referenceDate: string; // ISO
  currency: AnalysisCurrency;
  usdCdfRate: number;
  /** CA mensuel (ventes CONFIRMED/PAID/DELIVERED), mois en cours inclus (il sera ignoré). */
  monthlyRevenue: MonthAmount[];
  productSales?: ProductSaleInput[];
  /** Achats de marchandises par mois, SI le schéma permet de les distinguer ; sinon omis. */
  monthlyPurchases?: MonthAmount[] | null;
  /** Taux de CMV déclaré par le tenant (0–1), utilisé en dernier recours. */
  declaredCmvRate?: number | null;
  /** Charges approuvées HORS achats de marchandises, par mois et catégorie. */
  monthlyCharges: MonthCategoryAmount[];
  /** Retraits du patron (Fonds RETRAIT VALIDE) par mois. */
  monthlyWithdrawals?: MonthAmount[];
  household?: HouseholdInput | null;
  balance: {
    cash: number; receivables: number;
    stock: StockLineInput[]; fixedAssets: FixedAssetInput[]; debts: DebtInput[];
  };
  declaredGuarantees?: DeclaredGuarantees | null;
  loan?: LoanRequest | null;
}

/* ── Types de sortie ─────────────────────────────────────────────────── */

export type Severity = "info" | "warning" | "critical";
export interface Signal { code: string; severity: Severity; message: string }
export type DossierStatus = "COMPLET" | "PROVISOIRE" | "INSUFFISANT";
export type CmvMethod = "UNIT_COST" | "PURCHASES_RATIO" | "DECLARED" | "UNAVAILABLE";
export type LimitingConstraint = "CAPACITE" | "GARANTIES" | "BESOIN" | "AUCUNE";

export interface RetainedRevenue {
  monthsAvailable: number; monthsWithActivity: number;
  monthly: Array<{ month: string; revenue: number; seasonalityIndex: number }>;
  average3: number | null; averageAll: number | null; retained: number; sufficient: boolean;
  volatile: boolean; method: string;
}
export interface CmvResult {
  method: CmvMethod; rate: number | null; amount: number | null; coverage: number | null; note: string;
}
export interface ResultTable {
  revenue: number; cmv: number | null; grossMargin: number | null; charges: number;
  netOperatingIncome: number | null;
}
export interface ChargeDetail { category: string; monthlyAverage: number; share: number }
export interface HouseholdResult {
  declared: boolean; lines: Array<{ key: string; label: string; amount: number }>;
  subtotal: number; unforeseen: number; total: number; otherIncome: number;
  ignoredOtherIncome: number; monthlyWithdrawals: number; withdrawalGap: number | null;
}
export interface CapacityResult {
  disposableIncome: number | null; capacity: number | null; rate: number; provisional: boolean;
}
export interface BalanceResult {
  cash: number; receivables: number; stock: number; stockValuedAtSalePrice: boolean;
  /** Vrai si seule une partie du stock a un coût d'achat connu (valorisation mixte). */
  stockValuationMixed?: boolean;
  fixedAssets: number; currentAssets: number; totalAssets: number;
  shortTermDebts: number; longTermDebts: number; totalDebts: number; equity: number;
}
export interface RatioResult {
  key: string; label: string; value: number | null; unit: "pourcentage" | "jours";
  threshold: number; comparator: ">" | ">=" | "<="; verdict: "bon" | "limite" | "faible" | "indéfini"; message: string;
}
export interface GuaranteeItem {
  kind: string; label: string; baseValue: number; factor: number; value: number;
  mobilizable: boolean; note: string;
}
export interface ScheduleRow { n: number; payment: number; interest: number; principal: number; balance: number }
export interface Simulation {
  amount: number; durationMonths: number; monthlyRate: number; mode: RepaymentMode;
  fees: number; netDisbursed: number; installment: number; totalRepaid: number; totalInterest: number;
  schedule: ScheduleRow[]; tieMonthly: number | null; tieAnnualNominal: number | null; tieAnnualEffective: number | null;
}
export interface Recommendation {
  amount: number | null; limitingConstraint: LimitingConstraint;
  byCapacity: number | null; byGuarantees: number; byNeed: number | null;
  installmentToCapacity: number | null; reason: string;
}

export interface CreditDossier {
  generatedAt: string; referenceDate: string; currency: AnalysisCurrency; usdCdfRate: number; params: CreditParams;
  summary: {
    status: DossierStatus; headline: string; recommendedAmount: number | null; limitingConstraint: LimitingConstraint;
    retainedRevenue: number; capacity: number | null; installment: number | null; installmentToCapacity: number | null;
    guaranteesTotal: number; guaranteeCoverage: number | null; requestedAmount: number | null; durationMonths: number;
  };
  results: { revenue: RetainedRevenue; cmv: CmvResult; table: ResultTable };
  charges: { monthlyTotal: number; byCategory: ChargeDetail[] };
  household: HouseholdResult & { capacity: CapacityResult };
  balance: BalanceResult;
  ratios: RatioResult[];
  guarantees: { items: GuaranteeItem[]; total: number; required: number | null; coverage: number | null };
  recommendation: Recommendation;
  simulation: Simulation | null;
  requestedSimulation: Simulation | null;
  signals: Signal[];
  dataQuality: { missing: Array<{ field: string; impact: string; severity: Severity }>; usable: boolean };
}

/* ── Outils ──────────────────────────────────────────────────────────── */

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const pos = (v: unknown): number => Math.max(0, num(v));
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

function fmt(amount: number, currency: string): string {
  const d = currency === "USD" ? 2 : 0;
  const [i, f] = Math.abs(amount).toFixed(d).split(".");
  const grouped = i.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${amount < 0 ? "-" : ""}${grouped}${f ? "," + f : ""} ${currency}`;
}
const pct = (v: number): string => `${(v * 100).toFixed(1).replace(".", ",")} %`;

/** Convertit un montant vers la monnaie d'analyse (taux = CDF pour 1 USD). */
export function convertAmount(amount: number, from: string, to: AnalysisCurrency, usdCdfRate: number): number {
  if (!Number.isFinite(amount)) return 0;
  if (from === to) return amount;
  if (!(usdCdfRate > 0)) return 0;
  if (from === "CDF" && to === "USD") return amount / usdCdfRate;
  if (from === "USD" && to === "CDF") return amount * usdCdfRate;
  return 0;
}

/** Clé "YYYY-MM" de la date (heure de Kinshasa, UTC+1). */
export function monthKeyOf(date: Date): string {
  const s = new Date(date.getTime() + 60 * 60 * 1000);
  return `${s.getUTCFullYear()}-${String(s.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Les n mois COMPLETS précédant le mois de la date de référence, du plus ancien au plus récent. */
export function previousMonthKeys(referenceDate: Date, n: number): string[] {
  const s = new Date(referenceDate.getTime() + 60 * 60 * 1000);
  let y = s.getUTCFullYear();
  let m = s.getUTCMonth() + 1; // mois en cours (exclu)
  const keys: string[] = [];
  for (let i = 0; i < n; i++) {
    m -= 1;
    if (m === 0) { m = 12; y -= 1; }
    keys.unshift(`${y}-${String(m).padStart(2, "0")}`);
  }
  return keys;
}

/* ── 1. CA retenu (prudent) ──────────────────────────────────────────── */

export function computeRetainedRevenue(input: Pick<CreditInput, "monthlyRevenue" | "referenceDate">, params: CreditParams): RetainedRevenue {
  const keys = previousMonthKeys(new Date(input.referenceDate), params.historyWindowMonths);
  const byMonth = new Map<string, number>();
  for (const r of input.monthlyRevenue) if (keys.includes(r.month)) byMonth.set(r.month, (byMonth.get(r.month) ?? 0) + num(r.amount));
  const first = keys.findIndex((k) => (byMonth.get(k) ?? 0) > 0);
  const months = first === -1 ? [] : keys.slice(first);
  const values = months.map((k) => byMonth.get(k) ?? 0);
  const averageAll = values.length ? sum(values) / values.length : null;
  const average3 = values.length >= 3 ? sum(values.slice(-3)) / 3 : null;
  const sufficient = values.length >= params.minMonthsHistory;
  const retained = sufficient && average3 !== null && averageAll !== null ? Math.min(average3, averageAll) : averageAll ?? 0;
  const volatile = average3 !== null && averageAll !== null && averageAll > 0
    ? Math.abs(average3 - averageAll) / Math.max(average3, averageAll) > params.concordanceTolerance
    : false;
  return {
    monthsAvailable: values.length,
    monthsWithActivity: values.filter((v) => v > 0).length,
    monthly: months.map((month, i) => ({
      month, revenue: values[i], seasonalityIndex: averageAll && averageAll > 0 ? values[i] / averageAll : 0,
    })),
    average3, averageAll, retained, sufficient, volatile,
    method: "Minimum entre la moyenne des 3 derniers mois complets et la moyenne de tous les mois complets disponibles",
  };
}

/* ── 2. CMV ──────────────────────────────────────────────────────────── */

export function computeCmv(
  input: Pick<CreditInput, "productSales" | "monthlyPurchases" | "declaredCmvRate">,
  revenue: RetainedRevenue,
  params: CreditParams,
): CmvResult {
  const products = input.productSales ?? [];
  const totalRev = sum(products.map((p) => pos(p.revenue)));
  const covered = products.filter((p) => p.unitCost !== null && num(p.unitCost) > 0 && num(p.unitPrice) > 0 && pos(p.revenue) > 0);
  const coveredRev = sum(covered.map((p) => pos(p.revenue)));
  const coverage = totalRev > 0 ? coveredRev / totalRev : 0;
  let rate: number | null = null;
  let method: CmvMethod = "UNAVAILABLE";
  let note = "Coût d'achat non disponible : CMV non calculé, aucune valeur inventée.";

  if (covered.length > 0 && coverage >= params.minUnitCostCoverage) {
    // Taux pondéré SMICO : Σ(prix d'achat / prix de vente × part dans le CA).
    rate = sum(covered.map((p) => (num(p.unitCost) / num(p.unitPrice)) * (pos(p.revenue) / coveredRev)));
    method = "UNIT_COST";
    note = `Taux pondéré par produit (coût d'achat / prix de vente), sur ${pct(coverage)} du CA.`;
  } else {
    const windowKeys = new Set(revenue.monthly.map((m) => m.month));
    const purchases = (input.monthlyPurchases ?? []).filter((p) => windowKeys.has(p.month)).reduce((a, p) => a + pos(p.amount), 0);
    const windowRevenue = sum(revenue.monthly.map((m) => m.revenue));
    if (purchases > 0 && windowRevenue > 0) {
      rate = purchases / windowRevenue;
      method = "PURCHASES_RATIO";
      note = "Taux global : achats de marchandises / CA de la période (aucun coût unitaire exploitable).";
    } else if (input.declaredCmvRate != null && Number.isFinite(input.declaredCmvRate) && input.declaredCmvRate > 0) {
      rate = input.declaredCmvRate;
      method = "DECLARED";
      note = "Taux de CMV déclaré par le commerçant, non vérifié par les achats.";
    }
  }
  return { method, rate, amount: rate === null ? null : rate * revenue.retained, coverage: totalRev > 0 ? coverage : null, note };
}

/* ── 3. Charges ──────────────────────────────────────────────────────── */

export function computeCharges(
  input: Pick<CreditInput, "monthlyCharges">,
  revenue: RetainedRevenue,
): { monthlyTotal: number; byCategory: ChargeDetail[] } {
  const keys = new Set(revenue.monthly.map((m) => m.month));
  const n = Math.max(1, revenue.monthsAvailable);
  const byCat = new Map<string, number>();
  for (const c of input.monthlyCharges) if (keys.has(c.month)) byCat.set(c.category, (byCat.get(c.category) ?? 0) + num(c.amount));
  const total = sum([...byCat.values()]) / n;
  const byCategory = [...byCat.entries()]
    .map(([category, v]) => ({ category, monthlyAverage: v / n, share: total > 0 ? v / n / total : 0 }))
    .sort((a, b) => b.monthlyAverage - a.monthlyAverage);
  return { monthlyTotal: total, byCategory };
}

/* ── 4. Ménage, capacité ─────────────────────────────────────────────── */

const HOUSEHOLD_LINES: Array<[keyof HouseholdInput, string]> = [
  ["rent", "Loyer"], ["food", "Nourriture"], ["education", "Éducation"], ["utilities", "Eau et électricité"],
  ["clothing", "Habillement"], ["communication", "Communication"], ["transport", "Transport"],
  ["sharing", "Partage (aide familiale)"], ["domestics", "Domestiques"], ["other", "Autres"],
];

export function computeHousehold(
  household: HouseholdInput | null | undefined,
  monthlyWithdrawals: MonthAmount[] | undefined,
  revenue: RetainedRevenue,
  params: CreditParams,
): HouseholdResult {
  const lines = household
    ? HOUSEHOLD_LINES.map(([key, label]) => ({ key: String(key), label, amount: pos(household[key]) })).filter((l) => l.amount > 0)
    : [];
  const subtotal = sum(lines.map((l) => l.amount));
  const unforeseen = subtotal * params.householdUnforeseenRate;
  let otherIncome = 0;
  let ignored = 0;
  for (const o of household?.otherIncome ?? []) {
    if (o.fromAnalyzedActivity) ignored += pos(o.amount); // double comptage : déjà dans le CA
    else otherIncome += pos(o.amount);
  }
  const keys = new Set(revenue.monthly.map((m) => m.month));
  const n = Math.max(1, revenue.monthsAvailable);
  const withdrawals = sum((monthlyWithdrawals ?? []).filter((w) => keys.has(w.month)).map((w) => pos(w.amount))) / n;
  const total = subtotal + unforeseen;
  return {
    declared: household != null && (subtotal > 0 || otherIncome > 0), lines, subtotal, unforeseen, total,
    otherIncome, ignoredOtherIncome: ignored, monthlyWithdrawals: withdrawals,
    withdrawalGap: household != null && subtotal > 0 ? withdrawals - total : null,
  };
}

export function computeCapacity(netOperatingIncome: number | null, hh: HouseholdResult, params: CreditParams): CapacityResult {
  if (netOperatingIncome === null) return { disposableIncome: null, capacity: null, rate: params.capacityRate, provisional: true };
  const disposable = netOperatingIncome - hh.total + hh.otherIncome;
  return { disposableIncome: disposable, capacity: Math.max(0, disposable) * params.capacityRate, rate: params.capacityRate, provisional: !hh.declared };
}

/* ── 5. Bilan ────────────────────────────────────────────────────────── */

export function computeBalance(input: CreditInput["balance"], referenceDate: string, params: CreditParams): BalanceResult {
  const limit = new Date(referenceDate);
  limit.setUTCMonth(limit.getUTCMonth() + params.shortTermMonths);
  let valuedAtSale = false;
  let withCost = false;
  const stock = sum(input.stock.map((s) => {
    const cost = s.unitCost !== null && num(s.unitCost) > 0 ? num(s.unitCost) : null;
    if (cost === null && pos(s.qte) > 0) valuedAtSale = true;
    if (cost !== null && pos(s.qte) > 0) withCost = true;
    return pos(s.qte) * (cost ?? pos(s.unitPrice));
  }));
  const fixed = sum(input.fixedAssets.map((a) => pos(a.netValue)));
  let st = 0; let lt = 0;
  for (const d of input.debts) {
    const due = d.dueDate ? new Date(d.dueDate).getTime() : NaN;
    if (!Number.isFinite(due) || due <= limit.getTime()) st += pos(d.amount); else lt += pos(d.amount);
  }
  const cash = num(input.cash);
  const receivables = pos(input.receivables);
  const currentAssets = Math.max(0, cash) + receivables + stock;
  const total = currentAssets + fixed;
  return {
    cash, receivables, stock, stockValuedAtSalePrice: valuedAtSale, stockValuationMixed: valuedAtSale && withCost, fixedAssets: fixed, currentAssets, totalAssets: total,
    shortTermDebts: st, longTermDebts: lt, totalDebts: st + lt, equity: total - (st + lt),
  };
}

/* ── 6. Simulation de crédit ─────────────────────────────────────────── */

/** Annuité constante (PMT) ; taux nul → montant / durée. */
export function pmt(amount: number, monthlyRate: number, months: number): number {
  if (!(months > 0) || !(amount > 0)) return 0;
  if (!(monthlyRate > 0)) return amount / months;
  return (amount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));
}

/** Montant finançable par une échéance donnée (valeur actuelle de l'annuité ; flat : P/n + P·r = échéance). */
export function amountForInstallment(installment: number, monthlyRate: number, months: number, mode: RepaymentMode = "D"): number {
  if (!(installment > 0) || !(months > 0)) return 0;
  if (mode === "C") return installment / (1 / months + Math.max(0, monthlyRate));
  if (!(monthlyRate > 0)) return installment * months;
  return (installment * (1 - Math.pow(1 + monthlyRate, -months))) / monthlyRate;
}

/** Taux effectif mensuel (équivalent de RATE d'Excel) par dichotomie ; null si indéfini. */
export function solveMonthlyIrr(netDisbursed: number, payments: number[]): number | null {
  if (!(netDisbursed > 0) || payments.length === 0) return null;
  if (sum(payments) < netDisbursed) return null;
  const pv = (r: number) => payments.reduce((acc, p, i) => acc + p / Math.pow(1 + r, i + 1), 0) - netDisbursed;
  let lo = 0; let hi = 1;
  while (pv(hi) > 0 && hi < 1e6) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

export function simulateLoan(
  amount: number, durationMonths: number, monthlyRate: number, mode: RepaymentMode,
  currency: string, feeRate = 0, feeFixed = 0,
): Simulation {
  const P = Math.max(0, amount);
  const n = Math.max(1, Math.round(durationMonths));
  const r = Math.max(0, monthlyRate);
  const fees = roundMoney(P * Math.max(0, feeRate) + Math.max(0, feeFixed), currency);
  const rawPayment = mode === "C" ? P / n + P * r : pmt(P, r, n);
  const installment = roundMoney(rawPayment, currency);
  const totalRepaid = roundMoney(rawPayment * n, currency);
  const schedule: ScheduleRow[] = [];
  let balance = P; let paid = 0;
  for (let i = 1; i <= n; i++) {
    const interest = mode === "C" ? P * r : balance * r;
    const last = i === n;
    const payment = last ? roundMoney(totalRepaid - paid, currency) : installment;
    const principal = last ? balance : mode === "C" ? P / n : rawPayment - interest;
    balance = last ? 0 : balance - principal;
    paid += payment;
    schedule.push({
      n: i, payment, interest: roundMoney(interest, currency), principal: roundMoney(principal, currency),
      balance: roundMoney(Math.max(0, balance), currency),
    });
  }
  const net = P - fees;
  const tie = solveMonthlyIrr(net, schedule.map((s) => s.payment));
  return {
    amount: P, durationMonths: n, monthlyRate: r, mode, fees, netDisbursed: roundMoney(net, currency),
    installment, totalRepaid, totalInterest: roundMoney(totalRepaid - P, currency), schedule,
    tieMonthly: tie, tieAnnualNominal: tie === null ? null : tie * 12, tieAnnualEffective: tie === null ? null : Math.pow(1 + tie, 12) - 1,
  };
}

/**
 * Échéance rapportée à la capacité, comparées dans la précision de la devise : l'échéance est
 * arrondie, la capacité doit l'être aussi, sinon le montant recommandé lui-même paraît la dépasser.
 */
export function installmentFit(installment: number, capacity: number | null, currency: string): { within: boolean; ratio: number } | null {
  if (capacity === null || !(capacity > 0)) return null;
  const limit = roundMoney(capacity, currency);
  const within = roundMoney(installment, currency) <= limit;
  return { within, ratio: within ? Math.min(1, installment / capacity) : installment / capacity };
}

/* ── 7. Garanties ────────────────────────────────────────────────────── */

export function computeGuarantees(
  input: Pick<CreditInput, "balance" | "declaredGuarantees">,
  balance: BalanceResult,
  params: CreditParams,
): { items: GuaranteeItem[]; total: number } {
  const h = params.haircuts;
  const items: GuaranteeItem[] = [];
  const add = (kind: string, label: string, base: number, factor: number, note = "", mobilizable = true) => {
    if (!(base > 0)) return;
    items.push({ kind, label, baseValue: base, factor, value: base * factor, mobilizable: mobilizable && factor > 0, note });
  };
  for (const a of input.balance.fixedAssets) {
    const cat = (a.category in h.assets ? a.category : "AUTRE") as AssetCategory;
    add("IMMOBILISATION", a.designation, pos(a.netValue), h.assets[cat], `Valeur nette × décote ${pct(h.assets[cat])}`);
  }
  add("STOCK", "Stock de marchandises", balance.stock, h.stock,
    balance.stockValuedAtSalePrice ? "Valorisé au prix de vente faute de coût d'achat : prudence" : "Valorisé au coût d'achat");
  add("LIQUIDITES", "Liquidités de l'activité", Math.max(0, balance.cash), h.cash, "Nécessaires à l'exploitation : décotées");
  const d = input.declaredGuarantees ?? {};
  add("EPARGNE", "Épargne déclarée", pos(d.savings), h.savings, "Sur déclaration, à bloquer");
  add("BIENS_MENAGE", "Biens du ménage", pos(d.householdGoods), h.householdGoods, "Sur déclaration");
  add("IMMEUBLE", "Bien immeuble", pos(d.realEstate), h.realEstate, "Sur déclaration, titre à vérifier");
  add("CO_DEBITEUR", d.coDebtorLabel ? `Co-débiteur : ${d.coDebtorLabel}` : "Co-débiteur", pos(d.coDebtor), h.coDebtor, "Engagement déclaré");
  add("DEPOT_LOCATIF", "Dépôt de garantie chez le bailleur", pos(d.rentalDeposit), h.rentalDeposit,
    "Peu mobilisable : non saisissable, compté pour zéro", false);
  return { items, total: sum(items.map((i) => i.value)) };
}

/* ── 8. Montant recommandé ───────────────────────────────────────────── */

export function computeRecommendation(args: {
  sufficient: boolean; capacity: number | null; guaranteesTotal: number; need: number | null;
  durationMonths: number; monthlyRate: number; mode: RepaymentMode; params: CreditParams;
}): Recommendation {
  const { capacity, need, params } = args;
  const byGuarantees = args.guaranteesTotal / params.collateralCoverage;
  const byCapacity = capacity === null ? null : amountForInstallment(capacity, args.monthlyRate, args.durationMonths, args.mode);
  const byNeed = need != null && need > 0 ? need : null;
  if (!args.sufficient || byCapacity === null) {
    return {
      amount: null, limitingConstraint: "AUCUNE", byCapacity, byGuarantees, byNeed, installmentToCapacity: null,
      reason: !args.sufficient
        ? `Historique insuffisant (moins de ${params.minMonthsHistory} mois complets) : aucun montant proposé.`
        : "Coût des marchandises vendues non disponible : capacité non calculable, aucun montant proposé.",
    };
  }
  const candidates: Array<[LimitingConstraint, number]> = [["CAPACITE", byCapacity], ["GARANTIES", byGuarantees]];
  if (byNeed !== null) candidates.push(["BESOIN", byNeed]);
  const [constraint, min] = candidates.reduce((a, b) => (b[1] < a[1] ? b : a));
  const amount = Math.max(0, Math.floor(min * 100) / 100);
  const label = { CAPACITE: "la capacité de remboursement", GARANTIES: "les garanties disponibles", BESOIN: "le besoin déclaré", AUCUNE: "" }[constraint];
  return { amount, limitingConstraint: constraint, byCapacity, byGuarantees, byNeed, installmentToCapacity: null, reason: `Le montant est limité par ${label}.` };
}

/* ── 9. Ratios ───────────────────────────────────────────────────────── */

function verdictOf(value: number | null, threshold: number, cmp: ">" | ">=" | "<="): RatioResult["verdict"] {
  if (value === null) return "indéfini";
  const ok = cmp === ">" ? value > threshold : cmp === ">=" ? value >= threshold : value <= threshold;
  if (ok) return "bon";
  const near = cmp === "<=" ? value <= threshold * 1.25 : value >= threshold * 0.8;
  return near ? "limite" : "faible";
}

export function computeRatios(args: {
  balance: BalanceResult; table: ResultTable; cmv: CmvResult; proposedCredit: number; params: CreditParams;
}): RatioResult[] {
  const { balance: b, table: t, params: p } = args;
  const th = p.thresholds;
  const out: RatioResult[] = [];
  const push = (key: string, label: string, value: number | null, unit: RatioResult["unit"], threshold: number,
    cmp: RatioResult["comparator"], phrase: (v: number, verdict: RatioResult["verdict"]) => string, undefinedMsg: string) => {
    const verdict = verdictOf(value, threshold, cmp);
    out.push({ key, label, value, unit, threshold, comparator: cmp, verdict, message: value === null ? undefinedMsg : phrase(value, verdict) });
  };
  const monthlyCmv = args.cmv.amount;
  push("rotationStock", "Rotation du stock", monthlyCmv && monthlyCmv > 0 ? (b.stock / monthlyCmv) * 30 : null, "jours",
    th.stockRotationMaxDays, "<=",
    (v, ver) => `Le stock se renouvelle en ${v.toFixed(0)} jours (seuil ${th.stockRotationMaxDays} j) : ${ver === "bon" ? "rotation saine" : "stock qui dort trop longtemps"}.`,
    "Rotation non calculable : CMV ou stock manquant.");
  push("liquidite", "Liquidité générale", b.shortTermDebts > 0 ? b.currentAssets / b.shortTermDebts : null, "pourcentage",
    th.liquidityMin, ">",
    (v, ver) => `L'actif circulant couvre ${pct(v)} des dettes à court terme : ${ver === "bon" ? "dettes couvertes" : "risque de tension de trésorerie"}.`,
    "Aucune dette à court terme : liquidité sans objet (favorable).");
  push("independance", "Indépendance financière", b.totalAssets > 0 ? b.equity / b.totalAssets : null, "pourcentage",
    th.independenceMin, ">",
    (v, ver) => `Les fonds propres financent ${pct(v)} de l'actif : ${ver === "bon" ? "structure indépendante" : "activité très endettée"}.`,
    "Actif nul : indépendance financière non calculable.");
  const debtPlusCredit = b.totalDebts + args.proposedCredit;
  push("solvabilite", "Solvabilité générale", debtPlusCredit > 0 ? b.equity / debtPlusCredit : null, "pourcentage",
    th.solvencyMin, ">=",
    (v, ver) => `Les fonds propres représentent ${pct(v)} des dettes et du crédit proposé : ${ver === "bon" ? "remboursement assuré par le patrimoine" : "patrimoine insuffisant face aux engagements"}.`,
    "Aucune dette ni crédit : solvabilité sans objet.");
  push("margeBrute", "Marge brute", t.grossMargin !== null && t.revenue > 0 ? t.grossMargin / t.revenue : null, "pourcentage",
    th.grossMarginMin, ">=",
    (v, ver) => `Marge brute (CA − CMV) / CA : ${pct(v)} : ${ver === "bon" ? "marge commerciale suffisante" : "marge commerciale faible"}.`,
    "Marge brute non calculable : CMV indisponible.");
  push("margeNette", "Marge nette d'exploitation", t.netOperatingIncome !== null && t.revenue > 0 ? t.netOperatingIncome / t.revenue : null, "pourcentage",
    th.netMarginMin, ">=",
    (v, ver) => `Revenu net d'exploitation / CA : ${pct(v)} : ${ver === "bon" ? "l'activité dégage un résultat" : "les charges absorbent l'essentiel de la marge"}.`,
    "Marge nette non calculable : CMV indisponible.");
  return out;
}

/* ── Dossier complet ─────────────────────────────────────────────────── */

export function buildCreditDossier(input: CreditInput, overrides?: DeepPartial<CreditParams>): CreditDossier {
  const params = resolveCreditParams(overrides);
  const signals: Signal[] = [];
  const missing: CreditDossier["dataQuality"]["missing"] = [];
  const cur = input.currency;

  const revenue = computeRetainedRevenue(input, params);
  const cmv = computeCmv(input, revenue, params);
  const charges = computeCharges(input, revenue);
  const hh = computeHousehold(input.household, input.monthlyWithdrawals, revenue, params);

  const grossMargin = cmv.amount === null ? null : revenue.retained - cmv.amount;
  const net = grossMargin === null ? null : grossMargin - charges.monthlyTotal;
  const table: ResultTable = { revenue: revenue.retained, cmv: cmv.amount, grossMargin, charges: charges.monthlyTotal, netOperatingIncome: net };
  const capacity = computeCapacity(net, hh, params);
  const balance = computeBalance(input.balance, input.referenceDate, params);
  const g = computeGuarantees(input, balance, params);

  const lo = { ...params.loan, ...(input.loan ?? {}) };
  const durationMonths = Math.max(1, Math.round(num(lo.durationMonths) || params.loan.durationMonths));
  const monthlyRate = lo.monthlyRate != null && Number.isFinite(lo.monthlyRate) ? lo.monthlyRate : params.loan.monthlyRate;
  const mode: RepaymentMode = lo.mode === "C" ? "C" : "D";
  const need = input.loan?.requestedAmount != null && input.loan.requestedAmount > 0 ? input.loan.requestedAmount : null;

  const rec = computeRecommendation({
    sufficient: revenue.sufficient, capacity: capacity.capacity, guaranteesTotal: g.total, need,
    durationMonths, monthlyRate, mode, params,
  });
  const simulation = rec.amount !== null && rec.amount > 0
    ? simulateLoan(rec.amount, durationMonths, monthlyRate, mode, cur, num(lo.feeRate), num(lo.feeFixed)) : null;
  if (simulation && capacity.capacity && capacity.capacity > 0) rec.installmentToCapacity = simulation.installment / capacity.capacity;
  const requestedSimulation = need !== null ? simulateLoan(need, durationMonths, monthlyRate, mode, cur, num(lo.feeRate), num(lo.feeFixed)) : null;

  const ratios = computeRatios({ balance, table, cmv, proposedCredit: rec.amount ?? need ?? 0, params });

  /* Qualité des données et signaux */
  if (!revenue.sufficient) {
    missing.push({ field: "Historique de ventes", severity: "critical",
      impact: `Seulement ${revenue.monthsAvailable} mois complet(s) : il en faut ${params.minMonthsHistory} pour proposer un montant.` });
    signals.push({ code: "HISTORIQUE_INSUFFISANT", severity: "critical",
      message: `Historique insuffisant : ${revenue.monthsAvailable} mois complet(s) sur ${params.minMonthsHistory} requis.` });
  }
  if (cmv.method === "UNAVAILABLE") {
    missing.push({ field: "Coût d'achat des marchandises", severity: "critical",
      impact: "CMV, marge, revenu net et capacité de remboursement ne sont pas calculables." });
  } else if (cmv.method !== "UNIT_COST") {
    missing.push({ field: "Coût d'achat unitaire par produit", severity: "warning",
      impact: "Le CMV repose sur un taux global : précision limitée." });
  }
  if (cmv.rate !== null && cmv.rate > 1) {
    signals.push({ code: "CMV_SUPERIEUR_CA", severity: "critical", message: `Le coût des marchandises (${pct(cmv.rate)} du CA) dépasse les ventes : vérifier les prix d'achat ou de vente.` });
  }
  if (revenue.volatile) {
    signals.push({ code: "CA_VOLATIL", severity: "warning",
      message: `Chiffre d'affaires irrégulier : moyenne 3 mois ${fmt(revenue.average3 ?? 0, cur)} contre moyenne globale ${fmt(revenue.averageAll ?? 0, cur)} (écart > ${pct(params.concordanceTolerance)}). Le plus faible est retenu.` });
  }
  if (revenue.sufficient && revenue.monthsWithActivity < revenue.monthsAvailable) {
    signals.push({ code: "MOIS_SANS_VENTE", severity: "info", message: `${revenue.monthsAvailable - revenue.monthsWithActivity} mois sans vente sur ${revenue.monthsAvailable}.` });
  }
  if (!hh.declared) {
    missing.push({ field: "Dépenses du ménage", severity: "critical", impact: "Capacité calculée sans charges du foyer : surestimée, dossier provisoire." });
  }
  if (hh.ignoredOtherIncome > 0) {
    signals.push({ code: "DOUBLE_COMPTAGE_EVITE", severity: "warning",
      message: `Un revenu de ${fmt(hh.ignoredOtherIncome, cur)} provenant de l'activité analysée a été ignoré dans « autres revenus » : il est déjà dans le chiffre d'affaires.` });
  }
  if (hh.withdrawalGap !== null && hh.withdrawalGap > 0) {
    signals.push({ code: "FUITE_DE_FONDS", severity: "warning",
      message: `Les retraits du patron (${fmt(hh.monthlyWithdrawals, cur)}/mois) dépassent les charges du ménage déclarées (${fmt(hh.total, cur)}) : des fonds de l'activité servent à autre chose.` });
  } else if (!hh.declared && hh.monthlyWithdrawals > 0) {
    signals.push({ code: "RETRAITS_SANS_MENAGE", severity: "info",
      message: `Le patron retire ${fmt(hh.monthlyWithdrawals, cur)}/mois : à rapprocher des charges du ménage une fois déclarées.` });
  }
  if (balance.stockValuedAtSalePrice) {
    missing.push({ field: "Coût d'achat du stock", severity: "warning", impact: "Stock valorisé au prix de vente : actif et garanties surévalués." });
  }
  if (input.balance.debts.length === 0) {
    signals.push({ code: "AUCUNE_DETTE", severity: "info", message: "Aucune dette en cours enregistrée : à vérifier avant de présenter le dossier." });
  }
  if (balance.equity < 0) signals.push({ code: "FONDS_PROPRES_NEGATIFS", severity: "critical", message: `Fonds propres négatifs (${fmt(balance.equity, cur)}).` });
  if (net !== null && net < 0) signals.push({ code: "RESULTAT_NEGATIF", severity: "critical", message: `Revenu net d'exploitation négatif (${fmt(net, cur)}/mois).` });
  if (g.items.some((i) => i.kind === "DEPOT_LOCATIF")) {
    signals.push({ code: "DEPOT_LOCATIF_EXCLU", severity: "info", message: "Le dépôt de garantie chez le bailleur n'est pas saisissable : il n'est pas compté dans les garanties." });
  }
  if (g.total <= 0) signals.push({ code: "SANS_GARANTIE", severity: "warning", message: "Aucune garantie mobilisable : le montant recommandé est nul." });
  signals.push({ code: "TAUX_CHANGE", severity: "info", message: `Analyse en ${cur} ; montants convertis au taux de ${input.usdCdfRate} CDF pour 1 USD.` });

  const critical = missing.some((m) => m.severity === "critical");
  const status: DossierStatus = !revenue.sufficient ? "INSUFFISANT" : critical ? "PROVISOIRE" : "COMPLET";
  const required = rec.amount !== null ? rec.amount * params.collateralCoverage : null;
  const coverage = rec.amount && rec.amount > 0 ? g.total / rec.amount : null;
  const headline = rec.amount === null
    ? rec.reason
    : rec.amount <= 0
      ? `Aucun montant ne peut être recommandé pour l'instant. ${rec.reason}`
      : `Vous pouvez espérer emprunter jusqu'à ${fmt(rec.amount, cur)} sur ${durationMonths} mois (échéance ${fmt(simulation?.installment ?? 0, cur)}). ${rec.reason}${status === "PROVISOIRE" ? " Dossier provisoire : données manquantes." : ""}`;

  return {
    generatedAt: new Date().toISOString(), referenceDate: input.referenceDate, currency: cur, usdCdfRate: input.usdCdfRate, params,
    summary: {
      status, headline, recommendedAmount: rec.amount, limitingConstraint: rec.limitingConstraint,
      retainedRevenue: revenue.retained, capacity: capacity.capacity, installment: simulation?.installment ?? null,
      installmentToCapacity: rec.installmentToCapacity, guaranteesTotal: g.total, guaranteeCoverage: coverage,
      requestedAmount: need, durationMonths,
    },
    results: { revenue, cmv, table },
    charges,
    household: { ...hh, capacity },
    balance, ratios,
    guarantees: { items: g.items, total: g.total, required, coverage },
    recommendation: rec, simulation, requestedSimulation, signals,
    dataQuality: { missing, usable: revenue.sufficient },
  };
}
