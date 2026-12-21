import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const cache = {};
const MAP = {
  "@/lib/business/rules": "../../src/lib/business/rules.ts",
  "./params": "../../src/lib/credit/params.ts",
  "./analysis": "../../src/lib/credit/analysis.ts",
  "./household": "../../src/lib/credit/household.ts",
};
function load(relative) {
  if (cache[relative]) return cache[relative];
  const exports = {};
  cache[relative] = exports;
  const source = readFileSync(new URL(relative, import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInThisContext(`(function(require, exports) { ${js}\n })`)((id) => (MAP[id] ? load(MAP[id]) : require(id)), exports);
  return exports;
}
const a = load("../../src/lib/credit/analysis.ts");
const h = load("../../src/lib/credit/household.ts");
const pdf = load("../../src/lib/credit/pdf.ts");

const REF = "2026-12-15T10:00:00.000Z";
const months = (n, f) => a.previousMonthKeys(new Date(REF), n).map((month, i) => ({ month, amount: f(i) }));
const input = (over = {}) => ({
  referenceDate: REF, currency: "USD", usdCdfRate: 2000,
  monthlyRevenue: months(6, () => 1000),
  productSales: [{ productId: "p1", designation: "A", revenue: 6000, unitPrice: 10, unitCost: 6 }],
  monthlyCharges: months(6, () => 100).map((m) => ({ ...m, category: "RENT" })),
  household: { food: 100, rent: 100 },
  balance: { cash: 0, receivables: 0, stock: [], fixedAssets: [], debts: [] },
  declaredGuarantees: { savings: 100000 },
  ...over,
});

test("ménage : convertit vers la monnaie d'analyse, ramène les revenus au mois, ignore un ménage vide", () => {
  assert.equal(h.toHouseholdInput(h.EMPTY_HOUSEHOLD("USD"), "USD", 2000), null);
  const data = { ...h.EMPTY_HOUSEHOLD("CDF"), charges: { food: 400000 }, otherIncomes: [{ label: "Conjoint", amount: 1200000, frequency: "YEARLY" }] };
  const out = h.toHouseholdInput(data, "USD", 2000);
  assert.equal(out.food, 200);
  assert.equal(out.otherIncome[0].amount, 50); // 1 200 000 CDF / an = 100 000 CDF / mois = 50 USD
  assert.equal(h.monthlyAmount(12, "WEEKLY"), 52);
});

test("garanties déclarées : converties, vides = null", () => {
  assert.equal(h.toDeclaredGuarantees(h.EMPTY_HOUSEHOLD("USD"), "USD", 2000), null);
  const data = { ...h.EMPTY_HOUSEHOLD("CDF"), declaredGuarantees: { savings: 2000000 } };
  assert.equal(h.toDeclaredGuarantees(data, "USD", 2000).savings, 1000);
});

test("PDF : dossier complet = résumé, résultats, charges, ménage, bilan, ratios, garanties, proposition", () => {
  const d = a.buildCreditDossier(input());
  assert.equal(d.summary.status, "COMPLET");
  const text = JSON.stringify(pdf.buildDossierPdfContent(d));
  for (const t of ["1. Résumé", "2. Tableau de résultats", "3. Charges", "4. Ménage", "5. Bilan", "6. Ratios", "7. Garanties", "8. Proposition et échéancier", "Montant pouvant être demandé"]) {
    assert.ok(text.includes(t), t);
  }
});

test("PDF : historique insuffisant = aucun montant inventé", () => {
  const d = a.buildCreditDossier(input({ monthlyRevenue: months(1, () => 500).slice(-1) }));
  assert.equal(d.summary.status, "INSUFFISANT");
  const text = JSON.stringify(pdf.buildDossierPdfContent(d));
  assert.ok(text.includes("historique de ventes insuffisant"));
  assert.ok(!text.includes("Montant pouvant être demandé"));
  assert.ok(text.includes("Aucune proposition chiffrée"));
});
