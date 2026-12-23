import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(relative, mocks = {}) {
  const exports = {};
  const source = readFileSync(new URL(relative, import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const execute = vm.runInThisContext(`(function(require, exports) { ${js}\n })`);
  execute(name => Object.hasOwn(mocks, name) ? mocks[name] : require(name), exports);
  return exports;
}

const plans = load("../../src/lib/payments/plans.ts");
const day = 86_400_000;
const tenantId = "aaaaaaaaaaaaaaaaaaaaaaa1";
const query = (value) => { const q = { select: () => q, lean: async () => value }; return q; };

function pricing(promoPlans, tenant = {}) {
  const promo = { code: "LIVE50", reduction: 50, status: "ACTIVE", uses: 0, maxUses: 10, startsAt: new Date(Date.now() - day), endsAt: new Date(Date.now() + day), plans: promoPlans };
  return load("../../src/lib/payments/pricing.ts", {
    "./plans": plans,
    "@/lib/models/Annee": { exists: async () => null, distinct: async () => [] },
    "@/lib/models/PlatformPromo": { findOne: ({ code }) => query(code === promo.code ? promo : null) },
    "@/lib/models/User": { Tenant: { findById: () => query(tenant), find: () => query([]) } },
    "@/lib/utils/db": async () => {},
  });
}
const price = (tarif, plan, promoCode) => tarif.computeSubscriptionPrice({ tenantId, plan, currency: "USD", promoCode });

test("code limité à Starter : 50 $ sur Starter, refusé sur Business et Premium", async () => {
  const tarif = pricing(["STARTER"]);
  const starter = await price(tarif, "STARTER", "live50");
  assert.equal(starter.error, null);
  assert.equal(starter.price.amount, 50);
  assert.equal((await price(tarif, undefined, "LIVE50")).price.amount, 50);
  for (const [plan, full] of [["BUSINESS", 170], ["PREMIUM", 200]]) {
    const refused = await price(tarif, plan, "LIVE50");
    assert.equal(refused.error, "Ce code promo est valable seulement sur le pack Starter.");
    assert.equal(refused.price.amount, full);
    assert.equal(refused.price.promoCode, null);
  }
});

test("code donné à l'inscription : même limite, sans bloquer l'achat d'un autre pack", async () => {
  const tarif = pricing(["STARTER"], { signupPromoCode: "LIVE50" });
  assert.equal((await price(tarif, "STARTER")).price.amount, 50);
  const business = await price(tarif, "BUSINESS");
  assert.equal(business.error, null);
  assert.equal(business.price.amount, 170);
});

test("anciens codes sans liste de packs : valables sur tous les packs", async () => {
  for (const legacy of [undefined, null, []]) {
    const tarif = pricing(legacy);
    assert.equal((await price(tarif, "STARTER", "LIVE50")).price.amount, 50);
    assert.equal((await price(tarif, "BUSINESS", "LIVE50")).price.amount, 85);
    assert.equal((await price(tarif, "PREMIUM", "LIVE50")).price.amount, 100);
  }
});

test("libellé des packs concernés", () => {
  assert.equal(plans.promoPlansLabel([]), null);
  assert.equal(plans.promoPlansLabel(["PREMIUM", "STARTER", "BUSINESS"]), null);
  assert.equal(plans.promoPlansLabel(["STARTER"]), "le pack Starter");
  assert.equal(plans.promoPlansLabel(["BUSINESS", "STARTER"]), "les packs Starter et Business");
});
