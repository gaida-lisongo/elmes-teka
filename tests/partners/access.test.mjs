import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

// Charge le module pur de la règle d'accès (sans Mongoose) en le transpilant à la volée.
const source = readFileSync(new URL("../../src/lib/partners/sharing.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const sharing = {};
vm.runInThisContext(`(function(require, exports) { ${js}\n })`)(() => ({}), sharing);
const { evaluateShareAccess, resolveShareStatus, normalizeScopes, canExportPdf, redactDossier } = sharing;

const NOW = new Date("2026-12-21T10:00:00Z");
const base = () => ({
  partnerId: "P1", tenantId: "T1", status: "ACCEPTE", anneeIds: ["A1", "A2"],
  scopes: ["RESUME", "RATIOS"], expiresAt: new Date("2027-03-21T10:00:00Z"), revokedAt: null,
});
const ctx = (over = {}) => ({ partnerId: "P1", anneeId: "A1", now: NOW, tenantId: "T1", ...over });

test("consentement accepté, valide, bon exercice : accès autorisé avec les portées consenties", () => {
  const r = evaluateShareAccess(base(), ctx());
  assert.equal(r.allowed, true);
  assert.deepEqual(r.scopes, ["RESUME", "RATIOS"]);
});

test("demande en attente ou refusée : refus", () => {
  for (const status of ["EN_ATTENTE", "REFUSE"]) {
    const r = evaluateShareAccess({ ...base(), status }, ctx());
    assert.deepEqual(r, { allowed: false, reason: "NON_ACCEPTE" });
  }
});

test("consentement révoqué : refus, même si la date n'est pas atteinte", () => {
  assert.deepEqual(evaluateShareAccess({ ...base(), status: "REVOQUE" }, ctx()), { allowed: false, reason: "REVOQUE" });
  assert.deepEqual(evaluateShareAccess({ ...base(), revokedAt: new Date("2026-12-20") }, ctx()), { allowed: false, reason: "REVOQUE" });
});

test("consentement expiré : refus, y compris à l'instant exact de l'échéance", () => {
  assert.deepEqual(evaluateShareAccess({ ...base(), expiresAt: new Date("2026-12-01") }, ctx()), { allowed: false, reason: "EXPIRE" });
  assert.deepEqual(evaluateShareAccess({ ...base(), expiresAt: NOW }, ctx()), { allowed: false, reason: "EXPIRE" });
  assert.deepEqual(evaluateShareAccess({ ...base(), expiresAt: null }, ctx()), { allowed: false, reason: "EXPIRE" });
});

test("autre tenant : refus", () => {
  assert.deepEqual(evaluateShareAccess(base(), ctx({ tenantId: "T2" })), { allowed: false, reason: "TENANT_DIFFERENT" });
});

test("autre partenaire : refus", () => {
  assert.deepEqual(evaluateShareAccess(base(), ctx({ partnerId: "P2" })), { allowed: false, reason: "PARTENAIRE_DIFFERENT" });
});

test("autre exercice : refus", () => {
  assert.deepEqual(evaluateShareAccess(base(), ctx({ anneeId: "A9" })), { allowed: false, reason: "EXERCICE_NON_PARTAGE" });
});

test("consentement absent : refus", () => {
  assert.equal(evaluateShareAccess(null, ctx()).allowed, false);
});

test("statut affiché : expirée déduite de la date, jamais stockée", () => {
  assert.equal(resolveShareStatus(base(), NOW), "ACCEPTE");
  assert.equal(resolveShareStatus({ ...base(), expiresAt: new Date("2026-01-01") }, NOW), "EXPIRE");
  assert.equal(resolveShareStatus({ ...base(), status: "EN_ATTENTE", expiresAt: null }, NOW), "EN_ATTENTE");
});

test("portées : valeurs inconnues ignorées, résumé toujours inclus, PDF seulement si tout est partagé", () => {
  assert.deepEqual(normalizeScopes(["RATIOS", "CLIENTS", "x"]), ["RESUME", "RATIOS"]);
  assert.equal(canExportPdf(["RESUME", "RATIOS"]), false);
  assert.equal(canExportPdf(normalizeScopes(["RESULTATS", "BILAN", "RATIOS", "GARANTIES", "MENAGE", "SIMULATEUR"])), true);
});

test("masquage : ce qui n'est pas consenti disparaît du dossier", () => {
  const dossier = {
    summary: { guaranteesTotal: 500, guaranteeCoverage: 1.2 },
    results: { revenue: { monthly: [{ month: "2026-11", revenue: 10 }], average3: 1, averageAll: 1, retained: 9 }, cmv: { amount: 4, rate: 0.4, coverage: 1 }, table: { revenue: 9, cmv: 4, grossMargin: 5, charges: 2, netOperatingIncome: 3 } },
    charges: { monthlyTotal: 2, byCategory: [{ category: "RENT" }] },
    household: { declared: true, lines: [{ key: "rent", amount: 5 }], subtotal: 5, unforeseen: 1, total: 6, otherIncome: 2, ignoredOtherIncome: 0, monthlyWithdrawals: 1, withdrawalGap: 0, capacity: { capacity: 7 } },
    balance: { cash: 1, receivables: 1, stock: 1, stockValuedAtSalePrice: false, fixedAssets: 1, currentAssets: 3, totalAssets: 4, shortTermDebts: 1, longTermDebts: 1, totalDebts: 2, equity: 2 },
    ratios: [{ key: "a" }], guarantees: { items: [{ kind: "x" }], total: 500, required: 100, coverage: 1.2 },
    simulation: { amount: 1 }, requestedSimulation: { amount: 2 },
  };
  const out = redactDossier(dossier, ["RESUME"]);
  assert.equal(out.results.table.revenue, 0);
  assert.deepEqual(out.charges.byCategory, []);
  assert.deepEqual(out.household.lines, []);
  assert.equal(out.household.capacity.capacity, 7, "la capacité reste dans le résumé");
  assert.equal(out.balance.totalAssets, 0);
  assert.deepEqual(out.ratios, []);
  assert.equal(out.guarantees.total, 0);
  assert.equal(out.simulation, null);
  assert.equal(dossier.balance.totalAssets, 4, "l'original n'est pas modifié");
  const full = redactDossier(dossier, ["RESUME", "BILAN", "RATIOS"]);
  assert.equal(full.balance.totalAssets, 4);
  assert.equal(full.ratios.length, 1);
});
