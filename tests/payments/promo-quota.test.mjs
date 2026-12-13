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

/* Collection en mémoire : chaque updateOne évalue son filtre puis écrit sans céder
   la main, comme une écriture MongoDB sur un document unique. */
function promoStore(promo) {
  const matches = (filter) => {
    if (filter.code !== promo.code) return false;
    if (filter.status && promo.status !== filter.status) return false;
    if (filter.startsAt && !(promo.startsAt <= filter.startsAt.$lte)) return false;
    if (filter.endsAt && !(promo.endsAt >= filter.endsAt.$gte)) return false;
    if (filter.uses?.$gt !== undefined && !(promo.uses > filter.uses.$gt)) return false;
    if (filter.$or && !(promo.maxUses === null || promo.uses < promo.maxUses)) return false;
    return true;
  };
  return {
    promo,
    async updateOne(filter, update) {
      await new Promise((resolve) => setImmediate(resolve));
      if (!matches(filter)) return { modifiedCount: 0 };
      promo.uses += update.$inc.uses;
      return { modifiedCount: 1 };
    },
  };
}

function annees(docs) {
  return {
    findOneAndUpdate(filter, update) {
      const doc = docs.find((d) => d._id === filter._id && d.provider.promoClaimed === filter["provider.promoClaimed"] && d.provider.status !== "PAID");
      const before = doc ? structuredClone(doc) : null;
      if (doc) doc.provider.promoClaimed = update.$set["provider.promoClaimed"];
      const query = { select: () => query, lean: async () => before };
      return query;
    },
    findOne(filter) {
      const doc = docs.find((d) => d._id === filter._id);
      const query = { select: () => query, lean: async () => (doc ? structuredClone(doc) : null) };
      return query;
    },
    async updateOne(filter, update) {
      const doc = docs.find((d) => d._id === filter._id && (!filter.status || d.status === filter.status));
      if (!doc) return { modifiedCount: 0 };
      for (const [key, value] of Object.entries(update.$set)) {
        if (key.startsWith("provider.")) doc.provider[key.slice(9)] = value;
        else doc[key] = value;
      }
      return { modifiedCount: 1 };
    },
  };
}

function modules(store, docs = []) {
  return load("../../src/lib/payments/flexpay-results.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/models/Annee": annees(docs),
    "@/lib/models/PlatformPromo": store,
    "@/lib/models/Promotion": {},
    "@/lib/models/User": { Tenant: { findById: () => ({ select: () => ({ lean: async () => null }) }) } },
    "@/lib/admin/notify": { scheduleAdminNotification() {} },
    "@/lib/events/conversion": { schedulePackPurchase() {} },
    "@/lib/cache/redis": { invalidateCache: async () => {} },
    "@/lib/platform/data": { PUBLIC_PROMOS_CACHE_KEY: "public:promos:active" },
    "@/lib/utils/db": async () => {},
  });
}

const day = 86_400_000;
const A1 = "aaaaaaaaaaaaaaaaaaaaaaa1";
const A2 = "aaaaaaaaaaaaaaaaaaaaaaa2";
const activePromo = (overrides = {}) => ({ code: "S1-01", status: "ACTIVE", uses: 0, maxUses: 10, startsAt: new Date(Date.now() - day), endsAt: new Date(Date.now() + day), ...overrides });

test("quota : 15 inscriptions simultanées pour 10 places, exactement 10 réservations", async () => {
  const store = promoStore(activePromo());
  const { claimPromoUse } = modules(store);
  const results = await Promise.all(Array.from({ length: 15 }, () => claimPromoUse("S1-01")));
  assert.equal(results.filter(Boolean).length, 10);
  assert.equal(store.promo.uses, 10);
});

test("quota : code expiré, désactivé ou illimité", async () => {
  assert.equal(await modules(promoStore(activePromo({ endsAt: new Date(Date.now() - 1000) }))).claimPromoUse("S1-01"), false);
  assert.equal(await modules(promoStore(activePromo({ status: "DISABLED" }))).claimPromoUse("S1-01"), false);
  const unlimited = promoStore(activePromo({ maxUses: null, uses: 500 }));
  assert.equal(await modules(unlimited).claimPromoUse("S1-01"), true);
  assert.equal(unlimited.promo.uses, 501);
  assert.equal(await modules(unlimited).claimPromoUse(null), true);
});

test("échec de paiement : la place est rendue une seule fois, jamais sous zéro", async () => {
  const store = promoStore(activePromo({ uses: 10 }));
  const docs = [{ _id: A1, tenantId: "t1", status: "PENDING", debut: new Date(), fin: new Date(), plan: "STARTER", provider: { status: "PENDING", promoCode: "S1-01", promoClaimed: true, orderNumber: "O1" } }];
  const { applyAnneePayment, releaseAnneePromoClaim, releasePromoUse } = modules(store, docs);
  assert.equal((await applyAnneePayment(A1, { status: "ECHEC", orderNumber: "O1" })).state, "FAILED");
  assert.equal(store.promo.uses, 9);
  assert.equal(docs[0].provider.promoClaimed, false);
  await releaseAnneePromoClaim(A1);
  assert.equal(store.promo.uses, 9);
  const empty = promoStore(activePromo({ uses: 0 }));
  await modules(empty).releasePromoUse("S1-01");
  assert.equal(empty.promo.uses, 0);
  assert.equal(typeof releasePromoUse, "function");
});

test("paiement confirmé : une place réservée n'est pas comptée deux fois", async () => {
  const store = promoStore(activePromo({ uses: 3 }));
  const docs = [
    { _id: A1, tenantId: "t1", status: "PENDING", debut: new Date(), fin: new Date(), plan: "STARTER", provider: { status: "PENDING", promoCode: "S1-01", promoClaimed: true, orderNumber: "O1" } },
    { _id: A2, tenantId: "t1", status: "PENDING", debut: new Date(), fin: new Date(), plan: "STARTER", provider: { status: "PENDING", promoCode: "S1-01", promoClaimed: false, orderNumber: "O2" } },
  ];
  const { applyAnneePayment } = modules(store, docs);
  assert.equal((await applyAnneePayment(A1, { status: "SUCCES", orderNumber: "O1" })).state, "PAID");
  assert.equal(store.promo.uses, 3);
  /* Exercice créé avant la réservation atomique : compté au paiement, comme avant. */
  assert.equal((await applyAnneePayment(A2, { status: "SUCCES", orderNumber: "O2" })).state, "PAID");
  assert.equal(store.promo.uses, 4);
});
