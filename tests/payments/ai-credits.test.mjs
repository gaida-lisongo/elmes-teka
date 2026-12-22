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

/* Collection en mémoire : juste les opérateurs MongoDB utilisés par les paiements. */
const get = (doc, path) => path.split(".").reduce((value, key) => value?.[key], doc);
function matches(doc, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$or") return expected.some((f) => matches(doc, f));
    const actual = get(doc, key);
    if (expected === null) return actual === null || actual === undefined;
    if (expected instanceof Date) return actual?.getTime() === expected.getTime();
    if (typeof expected !== "object") return actual === expected;
    return Object.entries(expected).every(([op, arg]) => {
      if (op === "$elemMatch") return (actual ?? []).some((item) => matches(item, arg));
      if (op === "$not") return !matches(doc, { [key]: arg });
      if (op === "$gt") return actual > arg;
      if (op === "$ne") return actual !== arg;
      if (op === "$exists") return (actual !== undefined) === arg;
      throw new Error(`opérateur non simulé : ${op}`);
    });
  });
}
function apply(doc, filter, update) {
  const index = () => doc.aiRecharges.findIndex((item) => matches(item, filter.aiRecharges.$elemMatch));
  const position = filter.aiRecharges?.$elemMatch ? index() : -1;
  const write = (path, next) => {
    const keys = path.replace("$", String(position)).split(".");
    const last = keys.pop();
    const parent = keys.reduce((value, key) => (value[key] ??= {}), doc);
    parent[last] = next(parent[last]);
  };
  for (const [path, value] of Object.entries(update.$set ?? {})) write(path, () => structuredClone(value));
  for (const [path, value] of Object.entries(update.$inc ?? {})) write(path, (current) => (current ?? 0) + value);
  for (const [path, value] of Object.entries(update.$push ?? {})) write(path, (current) => [...(current ?? []), structuredClone(value)]);
}
function collection(docs) {
  const query = (data) => { const q = { select: () => q, lean: async () => data && structuredClone(data) }; return q; };
  return {
    findOne: (filter) => query(docs.find((d) => matches(d, filter)) ?? null),
    exists: async (filter) => docs.some((d) => matches(d, filter)),
    findOneAndUpdate(filter, update) {
      const doc = docs.find((d) => matches(d, filter));
      const before = doc ? structuredClone(doc) : null;
      if (doc) apply(doc, filter, update);
      return query(before);
    },
    async updateOne(filter, update) {
      const doc = docs.find((d) => matches(d, filter));
      if (!doc) return { modifiedCount: 0 };
      apply(doc, filter, update);
      return { modifiedCount: 1 };
    },
    async updateMany(filter, update) {
      const found = docs.filter((d) => matches(d, filter));
      for (const doc of found) apply(doc, filter, update);
      return { modifiedCount: found.length };
    },
  };
}

const ID = "222222222222222222222222";
const TENANT = "111111111111111111111111";
const exercice = (overrides = {}) => ({
  _id: ID, tenantId: TENANT, plan: "PREMIUM", status: "ACTIVE", debut: new Date("2026-01-01"), fin: new Date("2026-12-31"),
  provider: { status: "PAID", orderNumber: "O1", promoClaimed: true }, ...overrides,
});

function payments(docs) {
  return load("../../src/lib/payments/flexpay-results.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/models/Annee": collection(docs),
    "@/lib/models/PlatformPromo": {},
    "@/lib/models/Promotion": {},
    "@/lib/models/User": { Tenant: { findById: () => ({ select: () => ({ lean: async () => null }) }) } },
    "@/lib/admin/notify": { scheduleAdminNotification() {} },
    "@/lib/events/conversion": { schedulePackPurchase() {} },
    "@/lib/cache/redis": { invalidateCache: async () => {} },
    "@/lib/platform/data": { PUBLIC_PROMOS_CACHE_KEY: "public:promos:active" },
    "@/lib/utils/db": async () => {},
  });
}
const pendingAnnee = (plan = "PREMIUM") => exercice({ plan, status: "PENDING", provider: { status: "PENDING", orderNumber: "O1", promoClaimed: true } });
const paid = { success: true, status: "SUCCES", orderNumber: "O1" };

test("souscription Premium confirmée : 100 crédits, jamais remis à zéro par un replay", async () => {
  const docs = [pendingAnnee()];
  const { applyAnneePayment } = payments(docs);
  assert.equal((await applyAnneePayment(ID, paid)).state, "PAID");
  assert.equal(docs[0].aiCredits.total, 100);
  assert.equal(docs[0].aiCredits.used, 0);
  docs[0].aiCredits.used = 42;
  assert.equal((await applyAnneePayment(ID, paid)).state, "PAID");
  assert.equal(docs[0].aiCredits.total, 100);
  assert.equal(docs[0].aiCredits.used, 42);
});

test("souscription non Premium, en attente ou échouée : aucun crédit", async () => {
  for (const [plan, status] of [["BUSINESS", "SUCCES"], ["PREMIUM", "EN_ATTENTE"], ["PREMIUM", "ECHEC"]]) {
    const docs = [pendingAnnee(plan)];
    docs[0].provider.promoClaimed = false;
    await payments(docs).applyAnneePayment(ID, { ...paid, status });
    assert.equal(docs[0].aiCredits, undefined, `${plan} ${status}`);
  }
});

test("montée en gamme Premium : crédits posés une fois, crédits existants conservés", async () => {
  const upgrade = { from: "BUSINESS", target: "PREMIUM", amount: 80, reference: "UPGRADE-x", orderNumber: "O1", status: "PENDING" };
  for (const existing of [undefined, { total: 300, used: 7 }]) {
    const docs = [exercice({ plan: "BUSINESS", upgrade: { ...upgrade }, ...(existing ? { aiCredits: { ...existing } } : {}) })];
    const { applyUpgradePayment } = payments(docs);
    const confirm = () => applyUpgradePayment(ID, "UPGRADE-x", { ...paid, reference: "UPGRADE-x" }, TENANT);
    assert.equal((await confirm()).state, "PAID");
    assert.equal((await confirm()).state, "PAID");
    assert.equal(docs[0].plan, "PREMIUM");
    assert.equal(docs[0].aiCredits.total, existing?.total ?? 100);
    assert.equal(docs[0].aiCredits.used, existing?.used ?? 0);
  }
});

/* ── Recharge de crédits ── */

const plans = load("../../src/lib/payments/plans.ts");
function recharge({ docs = [exercice({ aiCredits: { total: 100, used: 90 } })], initiation = { success: true, orderNumber: "R1", raw: {} }, check = {} } = {}) {
  const calls = [];
  const results = payments(docs);
  const service = load("../../src/lib/utils/payment.service.ts", { "@/lib/auth/session": {}, "@/lib/utils/app-url": {}, "@/lib/utils/sms": {} });
  const actions = load("../../src/actions/credits.actions.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/auth/require-tenant": { getTenantSession: async () => ({ tenantId: TENANT }) },
    "@/lib/payments/flexpay-results": results,
    "@/lib/payments/plans": plans,
    "@/lib/payments/subscription-access": { getSubscriptionState: async () => ({ active: true }), SUBSCRIPTION_REQUIRED_MESSAGE: "" },
    "@/lib/utils/db": async () => {},
    "@/lib/models/Annee": collection(docs),
    "@/lib/utils/payment.service": {
      isUncertainInitiation: service.isUncertainInitiation,
      initiateCollection: async (payload) => { calls.push(payload); return initiation; },
      checkStatus: async (orderNumber) => ({ success: true, status: "SUCCES", orderNumber, reference: docs[0].aiRecharges[0].reference, ...check }),
    },
  });
  const confirm = (extra = {}) => results.applyAiRecharge(docs[0].aiRecharges[0].reference, { success: true, status: "SUCCES", orderNumber: "R1", reference: docs[0].aiRecharges[0].reference, ...extra });
  return { docs, calls, actions, results, confirm };
}

test("recharge : montant du barème serveur, crédits ajoutés après paiement et une seule fois", async () => {
  const f = recharge();
  const started = await f.actions.initiateRecharge(ID, "200cr", "0990000000");
  assert.equal(started.success, true);
  assert.equal(f.calls[0].amount, 6);
  assert.equal(f.calls[0].currency, "USD");
  assert.ok(f.calls[0].reference.startsWith(`RCH-${ID}-`));
  assert.equal(f.docs[0].aiRecharges[0].orderNumber, "R1");
  assert.equal(f.docs[0].aiCredits.total, 100, "rien avant confirmation");

  const [first, second] = await Promise.all([f.confirm(), f.confirm()]);
  assert.equal(first.state, "PAID");
  assert.equal(second.state, "PAID");
  await f.confirm();
  assert.equal(f.docs[0].aiCredits.total, 300);
  assert.equal(f.docs[0].aiCredits.used, 90);
  assert.equal(f.docs[0].aiRecharges[0].status, "PAID");
});

test("recharge : autre ordre, autre référence, autre montant, attente ou échec : rien n'est crédité", async () => {
  for (const extra of [{ orderNumber: "AUTRE" }, { reference: "RCH-autre" }, { raw: { amount: 1 } }, { status: "EN_ATTENTE" }, { status: "ECHEC" }, { success: false }]) {
    const f = recharge();
    await f.actions.initiateRecharge(ID, "50cr", "0990000000");
    assert.notEqual((await f.confirm(extra)).state, "PAID", JSON.stringify(extra));
    assert.equal(f.docs[0].aiCredits.total, 100);
  }
  const unknown = await recharge().results.applyAiRecharge(`RCH-${ID}-inventee`, { success: true, status: "SUCCES", orderNumber: "R1" });
  assert.equal(unknown.state, "FAILED");
});

test("recharge : refus avant paiement, et pas de second prélèvement tant que l'ordre attend", async () => {
  for (const args of [[ID, "9999cr", "0990000000"], [ID, "toString", "0990000000"], [ID, "50cr", "12"]]) {
    const f = recharge();
    assert.equal((await f.actions.initiateRecharge(...args)).success, false);
    assert.equal(f.calls.length, 0);
  }
  for (const overrides of [{ plan: "BUSINESS" }, { tenantId: "333333333333333333333333" }]) {
    const f = recharge({ docs: [exercice(overrides)] });
    assert.equal((await f.actions.initiateRecharge(ID, "50cr", "0990000000")).success, false);
    assert.equal(f.calls.length, 0);
  }
  const twice = recharge();
  await twice.actions.initiateRecharge(ID, "50cr", "0990000000");
  assert.equal((await twice.actions.initiateRecharge(ID, "50cr", "0990000000")).success, false);
  assert.equal(twice.calls.length, 1);

  const refused = recharge({ initiation: { success: false, error: "Solde insuffisant", raw: { code: "1" } } });
  assert.equal((await refused.actions.initiateRecharge(ID, "50cr", "0990000000")).success, false);
  assert.equal(refused.docs[0].aiRecharges[0].status, "FAILED");
});

test("recharge : « Vérifier le paiement » crédite une seule fois ; exercice Premium sans dotation", async () => {
  const f = recharge({ docs: [exercice()] });
  await f.actions.initiateRecharge(ID, "50cr", "0990000000");
  assert.equal((await f.actions.verifyRecharge(ID)).success, true);
  assert.equal((await f.actions.verifyRecharge(ID)).success, false);
  assert.equal(f.docs[0].aiCredits.total, 150);
});

test("callback commun : une référence RCH- est confirmée par le type « recharge de crédits »", async () => {
  const applied = [];
  const route = load("../../src/app/api/payments/flexpay/callback/route.ts", {
    "next/server": { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } },
    "@/lib/payments/flexpay-results": {
      ANNEE_PREFIX: "ANNEE-", PROMO_PREFIX: "PROMO-", AI_RECHARGE_PREFIX: "RCH-",
      applyAiRecharge: async (reference) => { applied.push(reference); return { state: "PAID", message: "" }; },
    },
    "@/lib/utils/payment.service": { isValidCallbackKey: (_, key) => key === "ok", checkStatus: async () => ({ success: true, status: "SUCCES" }) },
    "@/lib/utils/realtime": { publishTenantEvent: async () => {} },
  });
  const request = (key) => ({
    nextUrl: new URL(`http://localhost/x?ref=RCH-${ID}-abc&key=${key}`),
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => ({ orderNumber: "R1" }),
  });
  assert.equal((await route.POST(request("faux"))).status, 401);
  assert.equal(applied.length, 0);
  assert.equal((await route.POST(request("ok"))).body.state, "PAID");
  assert.deepEqual(applied, [`RCH-${ID}-abc`]);
});
