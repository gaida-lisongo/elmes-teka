import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(relative, mocks = {}) {
  const exports = {};
  const source = readFileSync(new URL(relative, import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInThisContext(`(function(require, exports) { ${js}\n })`)((name) => mocks[name], exports);
  return exports;
}

const rules = load("../../src/lib/business/rules.ts");
const mocks = { "@/lib/business/rules": rules };
const period = load("../../src/lib/financial-statements/period.ts", mocks);
const c = load("../../src/lib/financial-statements/compute.ts", mocks);
const money = load("../../src/lib/utils/money.ts");
const pdf = load("../../src/lib/financial-statements/pdf.ts", { ...mocks, "@/lib/utils/money": money });

const iso = (p) => [p.start.toISOString(), p.end.toISOString()];
const bounds = (choice, now) => iso(period.statementPeriod(choice, new Date(now)));

test("périodes : bornes à l'heure de Kinshasa (UTC+1)", () => {
  // 23 h 30 UTC le 22 = 00 h 30 le 23 à Kinshasa.
  assert.deepEqual(bounds("semaine", "2026-12-22T23:30:00Z"), ["2026-12-16T23:00:00.000Z", "2026-12-23T22:59:59.999Z"]);
  assert.deepEqual(bounds(1, "2026-12-23T10:00:00Z"), ["2026-11-23T23:00:00.000Z", "2026-12-23T22:59:59.999Z"]);
});

test("périodes : fins de mois", () => {
  assert.equal(bounds(1, "2026-02-28T10:00:00Z")[0], "2026-01-31T23:00:00.000Z"); // tout février
  assert.equal(bounds(1, "2028-02-29T10:00:00Z")[0], "2028-01-31T23:00:00.000Z"); // bissextile
  assert.equal(bounds(1, "2026-03-31T10:00:00Z")[0], "2026-02-28T23:00:00.000Z"); // tout mars
  assert.equal(bounds(1, "2026-03-30T10:00:00Z")[0], "2026-02-28T23:00:00.000Z");
  assert.equal(bounds(3, "2026-06-30T10:00:00Z")[0], "2026-03-31T23:00:00.000Z"); // avril à juin
});

test("périodes : passage d'année (un trimestre traverse deux exercices)", () => {
  assert.equal(bounds(3, "2027-01-15T10:00:00Z")[0], "2026-10-15T23:00:00.000Z");
  assert.equal(bounds(12, "2026-12-31T10:00:00Z")[0], "2025-12-31T23:00:00.000Z");
  assert.equal(bounds("semaine", "2027-01-02T10:00:00Z")[0], "2026-12-26T23:00:00.000Z");
});

test("périodes : choix validé", () => {
  for (const ok of ["semaine", 1, 7, 12]) assert.equal(period.parsePeriodChoice(ok), ok);
  for (const bad of [0, 13, 1.5, -1, "3", "mois", null, undefined, NaN, {}]) assert.equal(period.parsePeriodChoice(bad), null);
});

const start = new Date("2026-10-01T00:00:00Z");
const end = new Date("2026-12-31T00:00:00Z");
const day = new Date("2026-11-10T00:00:00Z");
const sale = (o) => ({ date: day, currency: "USD", amount: 100, reference: "V", status: "CONFIRMED", lines: [{ productId: "p1", qte: 2, total: 100 }], ...o });
const expense = (o) => ({ date: day, currency: "USD", amount: 30, reference: "D", status: "APPROVED", lines: [{ category: "RENT", label: "Loyer", amount: 30 }], ...o });
const run = (o) => c.computeStatements({ start, end, currencies: ["USD", "CDF"], sales: [], expenses: [], moves: [], costs: new Map(), ...o });

test("totaux : devises séparées, statuts exclus, hors période ignoré", () => {
  const s = run({
    sales: [sale(), sale({ status: "PENDING", amount: 7 }), sale({ status: "CANCELLED" }), sale({ status: "DRAFT" }), sale({ currency: "CDF", amount: 5000 }), sale({ date: new Date("2026-09-30T00:00:00Z") })],
    expenses: [expense(), expense({ status: "REJECTED" }), expense({ status: "PENDING", amount: 9 })],
    moves: [
      { date: day, currency: "USD", amount: 50, status: "VALIDE", kind: "APPORT" },
      { date: day, currency: "USD", amount: 8, status: "ANNULE", kind: "SORTIE" },
      { date: day, currency: "USD", amount: 4, status: "VALIDE", kind: "RETRAIT" },
    ],
  });
  const [usd, cdf] = s.byCurrency;
  assert.deepEqual([usd.sales, usd.salesCount, usd.expenses, usd.balance, usd.pendingSales, usd.pendingExpenses], [100, 1, 30, 70, 7, 9]);
  assert.deepEqual([usd.contributions, usd.withdrawals, usd.cashOut], [50, 4, 0]);
  assert.deepEqual([cdf.sales, cdf.expenses], [5000, 0]);
  assert.equal(s.journalTotal, 3);
});

test("bénéfice : achats comptés une seule fois ; inconnu si un coût manque ou dans une autre devise", () => {
  const purchase = expense({ amount: 80, lines: [{ category: "PURCHASE", label: "Stock", amount: 80 }] });
  const known = run({ sales: [sale()], expenses: [expense(), purchase], costs: new Map([["p1|USD", 20]]) }).byCurrency[0];
  assert.deepEqual([known.cogs, known.grossMargin, known.estimatedResult, known.balance, known.purchases], [40, 60, 30, -10, 80]);
  const unknown = run({ sales: [sale()], expenses: [purchase], costs: new Map([["p1|CDF", 1000]]) }).byCurrency[0];
  assert.deepEqual([unknown.cogs, unknown.estimatedResult, unknown.costCoverage, unknown.balance], [null, null, 0, 20]);
  assert.equal(run({ expenses: [purchase] }).byCurrency[0].estimatedResult, null);
});

test("période vide : message clair et aucun total inventé", () => {
  const s = run({});
  assert.deepEqual([s.empty, s.byCurrency.length, s.journalTotal], [true, 0, 0]);
  const doc = pdf.buildStatementsDocument({
    business: "Test", period: period.statementPeriod(1, new Date("2026-12-23T10:00:00Z")), editedAt: new Date("2026-12-23T10:00:00Z"),
    currencies: ["USD", "CDF"], statements: s, situation: { lines: [], unvaluedProducts: 0 },
  });
  const text = JSON.stringify(doc.content);
  assert.match(text, /Aucune vente, dépense ni mouvement/);
  assert.match(text, /du 24\/11\/2026 au 23\/12\/2026/);
  assert.match(text, /Non audité, non certifié/);
  assert.doesNotMatch(text, /capacité|garantie|score|ratio|ménage/i);
});

test("annexe bornée aux écritures les plus récentes", () => {
  const sales = Array.from({ length: 305 }, (_, i) => sale({ date: new Date(start.getTime() + i * 1000), reference: `V${i}` }));
  const s = run({ sales });
  assert.deepEqual([s.journal.length, s.journalTotal, s.journal[0].reference], [c.JOURNAL_LIMIT, 305, "V5"]);
});

test("situation : en cours à part, stock valorisé une seule fois, biens sur la date de fin", () => {
  const s = c.computeSituation({
    end, currencies: ["USD", "CDF"],
    receivables: [
      { currency: "USD", amount: 10, status: "EN_COURS", date: day },
      { currency: "USD", amount: 3, status: "CONTENTIEUX", date: day },
      { currency: "USD", amount: 99, status: "RECOUVREE", date: day },
      { currency: "USD", amount: 99, status: "EN_COURS", date: new Date("2027-02-01T00:00:00Z") },
    ],
    debts: [{ currency: "CDF", amount: 2000, status: "EN_COURS", date: day }],
    assets: [{ currency: "USD", value: 100, lifeYears: 5, acquired: new Date("2027-01-01T00:00:00Z"), status: "ACTIF" }],
    stock: [{ productId: "a", qte: 4 }, { productId: "b", qte: 2 }, { productId: "z", qte: 0 }],
    costs: new Map([["a|USD", 5], ["a|CDF", 14000]]),
  });
  assert.deepEqual(s.lines.map((l) => [l.currency, l.receivables, l.contentious, l.debts, l.stock, l.assets]), [["USD", 10, 3, 0, 20, 0], ["CDF", 0, 0, 2000, 0, 0]]);
  assert.equal(s.unvaluedProducts, 1);
});
