import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

// Charge src/lib/business/rules.ts (sans dépendance) en le transpilant à la volée.
const require = createRequire(import.meta.url);
function load(relative) {
  const exports = {};
  const source = readFileSync(new URL(relative, import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInThisContext(`(function(require, exports) { ${js}\n })`)(require, exports);
  return exports;
}
const r = load("../../src/lib/business/rules.ts");

test("statuts : recette = CONFIRMED/PAID/DELIVERED, PENDING à part, DRAFT/CANCELLED jamais", () => {
  for (const s of ["CONFIRMED", "PAID", "DELIVERED"]) assert.equal(r.isRevenueOrder(s), true, s);
  for (const s of ["PENDING", "DRAFT", "CANCELLED", "", null, undefined]) assert.equal(r.isRevenueOrder(s), false, String(s));
  assert.equal(r.isPendingOrder("PENDING"), true);
  assert.equal(r.isPendingOrder("CONFIRMED"), false);
  assert.deepEqual(r.revenueOrderMatch(), { status: { $in: ["CONFIRMED", "PAID", "DELIVERED"] } });
  assert.deepEqual(r.pendingOrderMatch(), { status: { $in: ["PENDING"] } });
  // Les ensembles sont disjoints et couvrent tous les statuts.
  const all = [...r.REVENUE_ORDER_STATUSES, ...r.PENDING_ORDER_STATUSES, ...r.VOID_ORDER_STATUSES];
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), ["CANCELLED", "CONFIRMED", "DELIVERED", "DRAFT", "PAID", "PENDING"]);
});

test("statuts : charge = dépense APPROVED (document), PENDING à part, REJECTED/CANCELLED jamais", () => {
  assert.equal(r.isChargeExpense("APPROVED"), true);
  for (const s of ["PENDING", "REJECTED", "CANCELLED", "PAID"]) assert.equal(r.isChargeExpense(s), false, s);
  assert.deepEqual(r.chargeExpenseMatch(), { status: { $in: ["APPROVED"] } });
  assert.deepEqual(r.pendingExpenseMatch(), { status: { $in: ["PENDING"] } });
  assert.deepEqual([...r.ENGAGED_EXPENSE_STATUSES].sort(), ["APPROVED", "PENDING"]);
  // Un filtre renvoyé ne partage pas le tableau source (aucune mutation possible).
  r.chargeExpenseMatch().status.$in.push("PENDING");
  assert.deepEqual(r.CHARGE_EXPENSE_STATUSES, ["APPROVED"]);
});

test("arrondis : USD au centime, CDF à l'unité, valeurs invalides à 0", () => {
  assert.equal(r.roundMoney(0.1 + 0.2, "USD"), 0.3);
  assert.equal(r.roundMoney(1.005, "USD"), 1.01);
  assert.equal(r.roundMoney(12.345, "USD"), 12.35);
  assert.equal(r.roundMoney(-12.345, "USD"), -12.35);
  assert.equal(r.roundMoney(1499.5, "CDF"), 1500);
  assert.equal(r.roundMoney(1499.4, "CDF"), 1499);
  assert.equal(r.roundMoney(Number.NaN, "USD"), 0);
  assert.equal(r.roundMoney(Number.POSITIVE_INFINITY, "CDF"), 0);
});

test("remise promotionnelle : arrondie dans la devise, bornée au sous-total", () => {
  // Ancien calcul : Math.round(12.5 * 10 / 100) = 1 USD au lieu de 1,25 USD.
  assert.equal(r.promotionDiscount(12.5, 10, "USD"), 1.25);
  assert.equal(r.promotionDiscount(12345, 15, "CDF"), 1852);
  assert.equal(r.promotionDiscount(100, 150, "USD"), 100);
  assert.equal(r.promotionDiscount(100, -5, "USD"), 0);
  assert.equal(r.promotionDiscount(0, 10, "USD"), 0);
});

test("totaux par devise : jamais d'addition USD + CDF, devises inconnues ignorées", () => {
  const lines = [
    { currency: "USD", amount: 0.1 },
    { currency: "USD", amount: 0.2 },
    { currency: "CDF", amount: 10000 },
    { currency: "EUR", amount: 999 },
    { currency: "CDF", amount: Number.NaN },
  ];
  assert.deepEqual(r.sumByCurrency(lines), [
    { currency: "USD", amount: 0.3 },
    { currency: "CDF", amount: 10000 },
  ]);
});

test("résultat = recettes − charges par devise (cas du compte de test, exercice 2026)", () => {
  const result = r.resultByCurrency(
    [{ currency: "USD", amount: 7200 }, { currency: "CDF", amount: 1421000 }],
    [{ currency: "CDF", amount: 10000 }],
  );
  assert.deepEqual(result, [
    { currency: "USD", revenue: 7200, charges: 0, result: 7200 },
    { currency: "CDF", revenue: 1421000, charges: 10000, result: 1411000 },
  ]);
  assert.deepEqual(r.resultByCurrency([], [{ currency: "USD", amount: 50 }]), [
    { currency: "USD", revenue: 0, charges: 50, result: -50 },
  ]);
});

test("panier moyen et pourcentages : aucune division par zéro", () => {
  assert.equal(r.averageBasket(7200, 6, "USD"), 1200);
  assert.equal(r.averageBasket(100, 3, "USD"), 33.33);
  assert.equal(r.averageBasket(1000, 3, "CDF"), 333);
  assert.equal(r.averageBasket(100, 0, "USD"), 0);
  assert.equal(r.percentOf(1, 4), 25);
  assert.equal(r.percentOf(5, 0), 0);
  assert.equal(r.percentOf(Number.NaN, 10), 0);
});

test("CA net par produit : la somme des lignes égale le montant de la vente", () => {
  // Vente : 2 lignes (100 + 300) et une remise de 40 (totalAmount = 360).
  const a = r.netLineRevenue(100, 360, 400);
  const b = r.netLineRevenue(300, 360, 400);
  assert.equal(a + b, 360);
  assert.equal(a, 90);
  // Lignes déjà nettes (total des lignes = totalAmount) : aucune double remise.
  assert.equal(r.netLineRevenue(250, 250, 250), 250);
  assert.equal(r.netLineRevenue(10, 0, 0), 0);
  assert.equal(r.netLineRevenueExpr().$multiply[0], "$commandes.total");
  assert.ok(r.netRatioStage().$set._netRatio);
});

test("trésorerie et fonds : sortie et retrait en négatif", () => {
  assert.equal(r.signedCashAmount("ENTREE", 50), 50);
  assert.equal(r.signedCashAmount("APPORT", 50), 50);
  assert.equal(r.signedCashAmount("SORTIE", 50), -50);
  assert.equal(r.signedCashAmount("RETRAIT", 50), -50);
  assert.equal(r.signedCashAmount("SORTIE", Number.NaN), 0);
  assert.equal(r.VALID_CASH_STATUS, "VALIDE");
});

test("journée de Kinshasa (UTC+1) : bornes UTC correctes autour de minuit", () => {
  // 20 déc. 2026, 23:30 UTC = 21 déc. 00:30 à Kinshasa : la journée est le 21.
  const late = r.businessDayBounds(new Date("2026-12-20T23:30:00Z"));
  assert.equal(late.start.toISOString(), "2026-12-20T23:00:00.000Z");
  assert.equal(late.end.toISOString(), "2026-12-21T22:59:59.999Z");
  // 21 déc. 10:00 UTC : même journée locale.
  const day = r.businessDayBounds(new Date("2026-12-21T10:00:00Z"));
  assert.equal(day.start.toISOString(), "2026-12-20T23:00:00.000Z");
  // 31 déc. 23:30 UTC = 1er janvier à Kinshasa.
  assert.deepEqual(r.businessYearMonth(new Date("2026-12-31T23:30:00Z")), { year: 2027, month: 1 });
  assert.deepEqual(r.businessYearMonth(new Date("2026-12-31T22:30:00Z")), { year: 2026, month: 12 });
  assert.equal(r.BUSINESS_TIMEZONE, "Africa/Kinshasa");
});

test("immobilisations : amortissement linéaire borné", () => {
  const base = { valeurAchat: 1000, dureeVieAns: 4, currency: "USD", dateAcquisition: new Date("2026-01-01T00:00:00Z") };
  // Un an après (365,25 j) : 750.
  assert.equal(r.straightLineNetValue({ ...base, now: new Date(Date.parse("2026-01-01T00:00:00Z") + 365.25 * 864e5) }), 750);
  // Acquisition future : pas de valeur supérieure au prix d'achat (ancien bug).
  assert.equal(r.straightLineNetValue({ ...base, now: new Date("2025-01-01T00:00:00Z") }), 1000);
  // Au-delà de la durée de vie : 0, jamais négatif.
  assert.equal(r.straightLineNetValue({ ...base, now: new Date("2035-01-01T00:00:00Z") }), 0);
  // Bien amorti ou cédé : 0 ; durée invalide : 0 (pas d'Infinity).
  assert.equal(r.straightLineNetValue({ ...base, status: "CEDE", now: new Date("2026-06-01T00:00:00Z") }), 0);
  assert.equal(r.straightLineNetValue({ ...base, dureeVieAns: 0, now: new Date("2026-06-01T00:00:00Z") }), 0);
  // CDF arrondi à l'unité.
  assert.equal(Number.isInteger(r.straightLineNetValue({ ...base, currency: "CDF", valeurAchat: 1000001, now: new Date("2026-03-01T00:00:00Z") })), true);
});
