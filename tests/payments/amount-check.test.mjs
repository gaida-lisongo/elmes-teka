import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const exports = {};
const source = readFileSync(new URL("../../src/lib/payments/flexpay-results.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
const mocks = {
  "next/cache": { revalidatePath() {} },
  "@/lib/models/Annee": {},
  "@/lib/models/PlatformPromo": {},
  "@/lib/models/Promotion": {},
  "@/lib/models/User": {},
  "@/lib/admin/notify": {},
  "@/lib/events/conversion": {},
  "@/lib/cache/redis": {},
  "@/lib/platform/data": {},
  "@/lib/utils/db": async () => {},
};
vm.runInThisContext(`(function(require, exports) { ${js}\n })`)(name => (Object.hasOwn(mocks, name) ? mocks[name] : require(name)), exports);
const { paymentMismatch } = exports;
const expected = { amount: 10, currency: "USD" };

test("montant/devise : concordance, écart et champs absents", () => {
  assert.equal(paymentMismatch({ amount: "10", currency: "USD" }, expected), false);
  assert.equal(paymentMismatch({ amount: 1, currency: "USD" }, expected), true);
  assert.equal(paymentMismatch({ amount: 10, currency: "CDF" }, expected), true);
  assert.equal(paymentMismatch({}, expected), false);
  assert.equal(paymentMismatch(undefined, expected), false);
});
