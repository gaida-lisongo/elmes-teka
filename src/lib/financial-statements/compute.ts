/*
 * Calculs des états financiers — FONCTIONS PURES (aucun Mongoose). Règles de `rules.ts` :
 * recette = vente confirmée/payée/livrée, charge = dépense approuvée, USD et CDF jamais additionnés.
 *
 * Coût des marchandises : un bénéfice n'est estimé que si CHAQUE article vendu dans la devise a un
 * coût d'achat connu dans cette même devise (aucune conversion). Les achats de marchandises sont
 * alors retirés des charges (sinon comptés deux fois). Sinon, seul le solde « ventes − dépenses »
 * est présenté, et il est dit qu'il n'est pas le bénéfice.
 */
import {
  OPEN_PAYABLE_STATUSES,
  OPEN_RECEIVABLE_STATUSES,
  VALID_CASH_STATUS,
  isChargeExpense,
  isPendingOrder,
  isRevenueOrder,
  roundMoney,
  straightLineNetValue,
  type MoneyCurrency,
} from "@/lib/business/rules";

/** Catégorie des achats de marchandises (Depense.depenses.category). */
export const PURCHASE_CATEGORY = "PURCHASE";
export const JOURNAL_LIMIT = 300;

export interface SaleRow {
  date: Date; currency: string; amount: number; reference: string; status: string;
  lines: Array<{ productId: string; qte: number; total: number }>;
}
export interface ExpenseRow {
  date: Date; currency: string; amount: number; reference: string; status: string;
  lines: Array<{ category?: string; label: string; amount: number }>;
}
export interface MoveRow {
  date: Date; currency: string; amount: number; status: string;
  kind: "ENTREE" | "SORTIE" | "APPORT" | "RETRAIT";
}

/** Coût d'achat unitaire par `costKey(produit, devise)`. */
export type CostMap = Map<string, number>;
export const costKey = (productId: string, currency: string) => `${productId}|${currency}`;

export interface CurrencyStatement {
  currency: MoneyCurrency;
  sales: number; salesCount: number;
  expenses: number; expenseCount: number;
  categories: Array<{ category: string; amount: number }>;
  /** Achats de marchandises (inclus dans `expenses`). */
  purchases: number;
  /** Ventes − toutes les dépenses approuvées (même chiffre que le journal). */
  balance: number;
  /** Coût des marchandises vendues ; null si un coût manque. */
  cogs: number | null;
  grossMargin: number | null;
  /** Ventes − coût des marchandises − dépenses hors achats ; null si un coût manque. */
  estimatedResult: number | null;
  /** Part (0–1) du montant des lignes vendues dont le coût est connu. */
  costCoverage: number;
  cashIn: number; cashOut: number; contributions: number; withdrawals: number;
  pendingSales: number; pendingSalesCount: number;
  pendingExpenses: number; pendingExpensesCount: number;
}

export interface JournalRow {
  date: Date; type: "Vente" | "Dépense"; reference: string; label: string; currency: MoneyCurrency; amount: number;
}

export interface Statements {
  byCurrency: CurrencyStatement[];
  /** Les lignes les plus récentes, en ordre chronologique, au plus `JOURNAL_LIMIT`. */
  journal: JournalRow[];
  journalTotal: number;
  /** Aucune vente, dépense ni mouvement d'argent compté. */
  empty: boolean;
}

export function computeStatements(input: {
  start: Date; end: Date; currencies: readonly MoneyCurrency[];
  sales: readonly SaleRow[]; expenses: readonly ExpenseRow[]; moves: readonly MoveRow[]; costs: CostMap;
}): Statements {
  const inPeriod = (row: { date: Date }) => row.date >= input.start && row.date <= input.end;
  const journal: JournalRow[] = [];
  const byCurrency: CurrencyStatement[] = [];

  for (const currency of input.currencies) {
    const mine = <T extends { date: Date; currency: string }>(rows: readonly T[]) => rows.filter((r) => r.currency === currency && inPeriod(r));
    const total = (rows: readonly { amount: number }[]) => roundMoney(rows.reduce((s, r) => s + r.amount, 0), currency);

    const allSales = mine(input.sales);
    const allExpenses = mine(input.expenses);
    const sales = allSales.filter((s) => isRevenueOrder(s.status));
    const pendingSales = allSales.filter((s) => isPendingOrder(s.status));
    const expenses = allExpenses.filter((e) => isChargeExpense(e.status));
    const pendingExpenses = allExpenses.filter((e) => e.status === "PENDING");
    const moves = mine(input.moves).filter((m) => m.status === VALID_CASH_STATUS);
    if (!sales.length && !expenses.length && !moves.length && !pendingSales.length && !pendingExpenses.length) continue;

    const categories = new Map<string, number>();
    const add = (category: string, amount: number) => categories.set(category, (categories.get(category) ?? 0) + amount);
    for (const e of expenses) {
      let fromLines = 0;
      for (const line of e.lines) { add(line.category || "OTHER", line.amount); fromLines += line.amount; }
      // Le montant du document fait foi : un écart avec ses lignes reste visible en « Autres ».
      if (Math.abs(e.amount - fromLines) > 0.001) add("OTHER", e.amount - fromLines);
    }

    let cogs = 0;
    let lineTotal = 0;
    let coveredTotal = 0;
    let missing = false;
    for (const sale of sales) {
      for (const line of sale.lines) {
        lineTotal += line.total;
        const cost = input.costs.get(costKey(line.productId, currency));
        if (cost === undefined) { missing = true; continue; }
        cogs += cost * line.qte;
        coveredTotal += line.total;
      }
    }
    // Sans aucune vente, on ne prétend pas connaître un bénéfice.
    const known = !missing && sales.some((s) => s.lines.length > 0);

    const salesTotal = total(sales);
    const expenseTotal = total(expenses);
    const purchases = roundMoney(categories.get(PURCHASE_CATEGORY) ?? 0, currency);
    const moveTotal = (kind: MoveRow["kind"]) => total(moves.filter((m) => m.kind === kind));

    byCurrency.push({
      currency,
      sales: salesTotal, salesCount: sales.length,
      expenses: expenseTotal, expenseCount: expenses.length,
      categories: [...categories].map(([category, amount]) => ({ category, amount: roundMoney(amount, currency) })).sort((a, b) => b.amount - a.amount),
      purchases,
      balance: roundMoney(salesTotal - expenseTotal, currency),
      cogs: known ? roundMoney(cogs, currency) : null,
      grossMargin: known ? roundMoney(salesTotal - cogs, currency) : null,
      estimatedResult: known ? roundMoney(salesTotal - cogs - (expenseTotal - purchases), currency) : null,
      costCoverage: lineTotal > 0 ? coveredTotal / lineTotal : 0,
      cashIn: moveTotal("ENTREE"), cashOut: moveTotal("SORTIE"),
      contributions: moveTotal("APPORT"), withdrawals: moveTotal("RETRAIT"),
      pendingSales: total(pendingSales), pendingSalesCount: pendingSales.length,
      pendingExpenses: total(pendingExpenses), pendingExpensesCount: pendingExpenses.length,
    });

    for (const s of sales) journal.push({ date: s.date, type: "Vente", reference: s.reference, label: "Vente", currency, amount: s.amount });
    for (const e of expenses) journal.push({ date: e.date, type: "Dépense", reference: e.reference, label: e.lines.map((l) => l.label).join(", "), currency, amount: e.amount });
  }

  journal.sort((a, b) => a.date.getTime() - b.date.getTime());
  return {
    byCurrency,
    journal: journal.slice(-JOURNAL_LIMIT),
    journalTotal: journal.length,
    empty: byCurrency.every((c) => !c.salesCount && !c.expenseCount && !c.cashIn && !c.cashOut && !c.contributions && !c.withdrawals),
  };
}

/* ── Situation : créances, dettes, stock, biens durables ─────────────── */

export interface OpenRow { currency: string; amount: number; status: string; date: Date }
export interface AssetRow { currency: string; value: number; lifeYears: number; acquired: Date; status: string }

export interface SituationLine {
  currency: MoneyCurrency;
  receivables: number; contentious: number; debts: number; disputed: number;
  stock: number; assets: number;
}
export interface Situation {
  lines: SituationLine[];
  /** Articles en stock sans coût d'achat connu : non valorisés. */
  unvaluedProducts: number;
}

export function computeSituation(input: {
  end: Date; currencies: readonly MoneyCurrency[];
  receivables: readonly OpenRow[]; debts: readonly OpenRow[]; assets: readonly AssetRow[];
  stock: ReadonlyArray<{ productId: string; qte: number }>; costs: CostMap;
}): Situation {
  /* Chaque article est valorisé une seule fois : coût en USD s'il existe, sinon en CDF. */
  const stockValue: Record<MoneyCurrency, number> = { USD: 0, CDF: 0 };
  let unvaluedProducts = 0;
  for (const item of input.stock) {
    if (!(item.qte > 0)) continue;
    const currency = (["USD", "CDF"] as const).find((c) => input.costs.has(costKey(item.productId, c)));
    if (!currency) { unvaluedProducts++; continue; }
    stockValue[currency] += item.qte * (input.costs.get(costKey(item.productId, currency)) as number);
  }

  const lines = input.currencies.map((currency): SituationLine => {
    const open = (rows: readonly OpenRow[], statuses: readonly string[]) =>
      roundMoney(rows.filter((r) => r.currency === currency && r.date <= input.end && statuses.includes(r.status)).reduce((s, r) => s + r.amount, 0), currency);
    const assets = input.assets
      .filter((a) => a.currency === currency && a.acquired <= input.end)
      .reduce((s, a) => s + straightLineNetValue({ valeurAchat: a.value, dureeVieAns: a.lifeYears, dateAcquisition: a.acquired, status: a.status, currency, now: input.end }), 0);
    return {
      currency,
      receivables: open(input.receivables, OPEN_RECEIVABLE_STATUSES),
      contentious: open(input.receivables, ["CONTENTIEUX"]),
      debts: open(input.debts, OPEN_PAYABLE_STATUSES),
      disputed: open(input.debts, ["LITIGIEUSE"]),
      stock: roundMoney(stockValue[currency], currency),
      assets: roundMoney(assets, currency),
    };
  });

  return { lines: lines.filter((l) => l.receivables || l.contentious || l.debts || l.disputed || l.stock || l.assets), unvaluedProducts };
}
