import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

// Charge les modules TS (sans Mongoose) en les transpilant à la volée, avec un petit résolveur d'imports.
const require = createRequire(import.meta.url);
const cache = {};
function load(relative) {
  if (cache[relative]) return cache[relative];
  const exports = {};
  cache[relative] = exports;
  const source = readFileSync(new URL(relative, import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const shim = (id) => {
    if (id === "@/lib/business/rules") return load("../../src/lib/business/rules.ts");
    if (id === "./params") return load("../../src/lib/credit/params.ts");
    return require(id);
  };
  vm.runInThisContext(`(function(require, exports) { ${js}\n })`)(shim, exports);
  return exports;
}
const a = load("../../src/lib/credit/analysis.ts");
const p = load("../../src/lib/credit/params.ts");

const REF = "2026-12-15T10:00:00.000Z"; // mois en cours = 2026-12 (ignoré)
const months = (n, f) => a.previousMonthKeys(new Date(REF), n).map((month, i) => ({ month, amount: f(i) }));

function baseInput(over = {}) {
  return {
    referenceDate: REF, currency: "USD", usdCdfRate: 2000,
    monthlyRevenue: months(6, () => 1000),
    productSales: [{ productId: "p1", designation: "A", revenue: 6000, unitPrice: 10, unitCost: 6 }],
    monthlyCharges: months(6, () => 100).map((m) => ({ ...m, category: "RENT" })),
    household: { food: 100, rent: 100, other: 0 },
    balance: { cash: 0, receivables: 0, stock: [], fixedAssets: [], debts: [] },
    declaredGuarantees: { savings: 100000 },
    ...over,
  };
}

test("simulation dégressive 970 / 7 mois / 5,5 % : échéance 170,69 et intérêts 224,80", () => {
  const s = a.simulateLoan(970, 7, 0.055, "D", "USD");
  assert.equal(s.installment, 170.69);
  assert.equal(s.totalInterest, 224.8);
  assert.equal(s.schedule.length, 7);
  assert.equal(s.schedule[6].balance, 0);
  const totalPaid = Math.round(s.schedule.reduce((x, r) => x + r.payment, 0) * 100) / 100;
  assert.equal(totalPaid, s.totalRepaid);
});

test("TIE : 5,5 %/mois = 66 %/an nominal sans frais ; les frais l'augmentent", () => {
  const s = a.simulateLoan(970, 7, 0.055, "D", "USD");
  assert.ok(Math.abs(s.tieMonthly - 0.055) < 1e-4);
  assert.ok(Math.abs(s.tieAnnualNominal - 0.66) < 1e-3);
  const withFees = a.simulateLoan(970, 7, 0.055, "D", "USD", 0.03);
  assert.ok(withFees.tieMonthly > s.tieMonthly);
});

test("intérêt constant (flat) : intérêts = P × taux × n", () => {
  const s = a.simulateLoan(1000, 10, 0.02, "C", "USD");
  assert.equal(s.totalInterest, 200);
  assert.equal(s.installment, 120);
});

test("CA retenu prudent : minimum entre moyenne 3 mois et moyenne globale, mois en cours ignoré", () => {
  const params = p.resolveCreditParams();
  const rev = months(6, (i) => (i < 3 ? 600 : 1000)); // global 800, 3 derniers 1000
  rev.push({ month: "2026-12", amount: 99999 });
  let r = a.computeRetainedRevenue({ monthlyRevenue: rev, referenceDate: REF }, params);
  assert.equal(r.retained, 800);
  assert.equal(r.volatile, true);
  const rev2 = months(6, (i) => (i < 3 ? 1000 : 600)); // global 800, 3 derniers 600
  r = a.computeRetainedRevenue({ monthlyRevenue: rev2, referenceDate: REF }, params);
  assert.equal(r.retained, 600);
  assert.equal(r.monthsAvailable, 6);
  assert.ok(r.monthly.every((m) => m.seasonalityIndex > 0));
});

test("CMV pondéré SMICO : Σ(coût / prix × part du CA)", () => {
  const params = p.resolveCreditParams();
  const revenue = a.computeRetainedRevenue({ monthlyRevenue: months(6, () => 1000), referenceDate: REF }, params);
  const cmv = a.computeCmv({
    productSales: [
      { productId: "a", designation: "A", revenue: 7000, unitPrice: 10, unitCost: 5 }, // 50 % × 70 %
      { productId: "b", designation: "B", revenue: 3000, unitPrice: 20, unitCost: 16 }, // 80 % × 30 %
    ],
  }, revenue, params);
  assert.equal(cmv.method, "UNIT_COST");
  assert.ok(Math.abs(cmv.rate - (0.5 * 0.7 + 0.8 * 0.3)) < 1e-9);
  assert.ok(Math.abs(cmv.amount - cmv.rate * 1000) < 1e-9);
});

test("CMV : repli sur achats / CA, sinon indisponible (jamais inventé)", () => {
  const params = p.resolveCreditParams();
  const revenue = a.computeRetainedRevenue({ monthlyRevenue: months(6, () => 1000), referenceDate: REF }, params);
  const global = a.computeCmv({ productSales: [], monthlyPurchases: months(6, () => 400) }, revenue, params);
  assert.equal(global.method, "PURCHASES_RATIO");
  assert.ok(Math.abs(global.rate - 0.4) < 1e-9);
  const none = a.computeCmv({ productSales: [{ productId: "a", designation: "A", revenue: 100, unitPrice: 10, unitCost: null }] }, revenue, params);
  assert.equal(none.method, "UNAVAILABLE");
  assert.equal(none.amount, null);
});

test("capacité = 50 % du revenu disponible (CA − CMV − charges − ménage + autres revenus)", () => {
  const d = a.buildCreditDossier(baseInput());
  // CA 1000, CMV 60 % = 600, charges 100 → net 300 ; ménage (100+100) × 1,1 = 220 → disponible 80 → capacité 40
  assert.equal(d.results.table.netOperatingIncome, 300);
  assert.ok(Math.abs(d.household.total - 220) < 1e-9);
  assert.ok(Math.abs(d.household.capacity.disposableIncome - 80) < 1e-9);
  assert.ok(Math.abs(d.household.capacity.capacity - 40) < 1e-9);
});

test("montant recommandé : limité par la capacité, puis par les garanties, puis par le besoin", () => {
  const byCap = a.buildCreditDossier(baseInput());
  assert.equal(byCap.summary.limitingConstraint, "CAPACITE");
  const expected = a.amountForInstallment(40, 0.055, 6, "D");
  assert.ok(Math.abs(byCap.summary.recommendedAmount - expected) < 0.01);
  assert.ok(byCap.summary.installmentToCapacity <= 1.001);

  const byGuar = a.buildCreditDossier(baseInput({ declaredGuarantees: { savings: 30 } }));
  assert.equal(byGuar.summary.limitingConstraint, "GARANTIES");
  assert.equal(byGuar.summary.recommendedAmount, 20); // 30 / 150 %
  assert.ok(byGuar.guarantees.coverage >= 1.5 - 1e-9);

  const byNeed = a.buildCreditDossier(baseInput({ loan: { requestedAmount: 50 } }));
  assert.equal(byNeed.summary.limitingConstraint, "BESOIN");
  assert.equal(byNeed.summary.recommendedAmount, 50);
});

test("moins de 3 mois d'historique : dossier insuffisant, aucun montant, le reste est affiché", () => {
  const d = a.buildCreditDossier(baseInput({ monthlyRevenue: months(2, () => 1000).map((m, i) => ({ ...m, month: a.previousMonthKeys(new Date(REF), 2)[i] })) }));
  assert.equal(d.summary.status, "INSUFFISANT");
  assert.equal(d.summary.recommendedAmount, null);
  assert.equal(d.simulation, null);
  assert.ok(d.results.revenue.monthsAvailable < 3);
  assert.ok(d.ratios.length >= 6);
  assert.ok(d.signals.some((s) => s.code === "HISTORIQUE_INSUFFISANT"));
});

test("CMV indisponible : aucun montant proposé", () => {
  const d = a.buildCreditDossier(baseInput({ productSales: [] }));
  assert.equal(d.results.cmv.method, "UNAVAILABLE");
  assert.equal(d.summary.recommendedAmount, null);
  assert.equal(d.summary.status, "PROVISOIRE");
});

test("pas de double comptage : un « autre revenu » issu de l'activité est ignoré et signalé", () => {
  const clean = a.buildCreditDossier(baseInput({ household: { food: 100, rent: 100, otherIncome: [{ label: "Conjoint", amount: 50 }] } }));
  const dup = a.buildCreditDossier(baseInput({
    household: { food: 100, rent: 100, otherIncome: [{ label: "Conjoint", amount: 50 }, { label: "Bénéfice des mêmes ventes", amount: 478.5, fromAnalyzedActivity: true }] },
  }));
  assert.equal(dup.household.otherIncome, 50);
  assert.equal(dup.household.ignoredOtherIncome, 478.5);
  assert.equal(dup.household.capacity.disposableIncome, clean.household.capacity.disposableIncome);
  assert.ok(dup.signals.some((s) => s.code === "DOUBLE_COMPTAGE_EVITE"));
});

test("retraits supérieurs aux charges du ménage : signal de fuite de fonds", () => {
  const d = a.buildCreditDossier(baseInput({ monthlyWithdrawals: months(6, () => 500) }));
  assert.ok(d.signals.some((s) => s.code === "FUITE_DE_FONDS"));
});

test("garanties : une seule table de décotes, dépôt locatif exclu, dettes dans les ratios", () => {
  const d = a.buildCreditDossier(baseInput({
    balance: {
      cash: 100, receivables: 50,
      stock: [{ productId: "p1", designation: "A", qte: 10, unitCost: 6, unitPrice: 10 }],
      fixedAssets: [{ designation: "Frigo", category: "MATERIEL", purchaseValue: 400, netValue: 200 }],
      debts: [{ label: "Fournisseur", amount: 100, dueDate: null }],
    },
    declaredGuarantees: { rentalDeposit: 500 },
  }));
  const frigo = d.guarantees.items.find((i) => i.label === "Frigo");
  assert.equal(frigo.value, 200 * p.DEFAULT_CREDIT_PARAMS.haircuts.assets.MATERIEL);
  assert.equal(d.guarantees.items.find((i) => i.kind === "DEPOT_LOCATIF").value, 0);
  assert.equal(d.balance.stock, 60); // au coût d'achat
  assert.equal(d.balance.totalDebts, 100);
  assert.equal(d.balance.equity, d.balance.totalAssets - 100);
  const liq = d.ratios.find((r) => r.key === "liquidite");
  assert.ok(Math.abs(liq.value - d.balance.currentAssets / 100) < 1e-9);
  // marge brute et marge nette sont deux ratios distincts
  const mb = d.ratios.find((r) => r.key === "margeBrute").value;
  const mn = d.ratios.find((r) => r.key === "margeNette").value;
  assert.ok(Math.abs(mb - 0.4) < 1e-9);
  assert.ok(mn < mb);
});

test("conversion explicite CDF → USD au taux saisi", () => {
  assert.equal(a.convertAmount(2000000, "CDF", "USD", 2000), 1000);
  assert.equal(a.convertAmount(5, "USD", "CDF", 2000), 10000);
});

test("échéance du montant recommandé : dans la capacité, à la précision de la devise", () => {
  const capacity = 312.456789;
  const max = a.amountForInstallment(capacity, 0.03, 6, "D");
  const sim = a.simulateLoan(Math.floor(max), 6, 0.03, "D", "USD");
  assert.equal(a.installmentFit(sim.installment, capacity, "USD").within, true);
  // échéance arrondie au centime supérieur : ni rouge, ni plus de 100 %
  const fit = a.installmentFit(312.46, capacity, "USD");
  assert.deepEqual(fit, { within: true, ratio: 1 });
  assert.equal(a.installmentFit(312.47, capacity, "USD").within, false);
  assert.equal(a.installmentFit(100, null, "USD"), null);
});
