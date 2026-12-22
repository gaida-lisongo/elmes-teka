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

const plans = load("../../src/lib/payments/plans.ts");
const { COMPARISON_GROUPS, COMPARISON_NOTES, countIncluded } = load("../../src/lib/marketing/pack-comparison.ts", {
  "@/lib/payments/plans": plans,
});
const features = COMPARISON_GROUPS.flatMap((group) => group.features);

test("10 groupes et 38 fonctionnalités distinctes", () => {
  assert.equal(COMPARISON_GROUPS.length, 10);
  assert.equal(features.length, 38);
  assert.equal(new Set(features.map((feature) => feature.label)).size, 38);
});

test("23 fonctionnalités en Starter, 36 en Business, 38 en Premium", () => {
  assert.deepEqual(["STARTER", "BUSINESS", "PREMIUM"].map((plan) => countIncluded(plan)), [23, 36, 38]);
});

test("nombre de boutiques et notes", () => {
  const stores = features.find((feature) => feature.values);
  assert.equal(Object.values(stores.values).join("|"), "1 boutique|5|Illimité");
  for (const feature of features) if (feature.note) assert.ok(COMPARISON_NOTES[feature.note]);
});
