import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

// Parcours complet des actions du Conseiller : ni clé réelle, ni réseau, ni base, ni Redis.
const require = createRequire(import.meta.url);
const ROOT = path.resolve(new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const TENANT = "a".repeat(24);
const ANNEE = "b".repeat(24);

function loader(stubs) {
  const cache = {};
  const load = (file) => {
    if (cache[file]) return cache[file];
    const exports = {};
    cache[file] = exports;
    const js = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    const shim = (id) => {
      if (id in stubs) return stubs[id];
      if (!id.startsWith("@/") && !id.startsWith(".")) return require(id);
      const base = id.startsWith("@/") ? path.join(ROOT, "src", id.slice(2)) : path.resolve(path.dirname(file), id);
      return load(`${base}.ts`);
    };
    vm.runInThisContext(`(function(require, exports) { ${js}\n })`)(shim, exports);
    return exports;
  };
  return (rel) => load(path.join(ROOT, "src", `${rel}.ts`));
}

/* Redis simulé : get, set et INCR + EXPIRE en transaction. */
function fakeRedis() {
  const store = new Map();
  const ttl = new Map();
  return {
    store, ttl,
    get: async (k) => store.get(k) ?? null,
    set: async (k, v, o) => {
      if (o.nx && store.has(k)) return null;
      store.set(k, v); ttl.set(k, o.ex);
      return "OK";
    },
    del: async (k) => Number(store.delete(k)),
    multi() {
      const ops = [];
      const chain = {
        incr: (k) => (ops.push(() => { const n = Number(store.get(k) ?? 0) + 1; store.set(k, String(n)); return n; }), chain),
        expire: (k, s) => (ops.push(() => { ttl.set(k, s); return 1; }), chain),
        exec: async () => ops.map((op) => op()),
      };
      return chain;
    },
  };
}

const redisStub = (redis) => ({
  getRedis: () => redis,
  NAMESPACE: "teka:test:",
  persistentTenantKey: (id, ...parts) => ["persist:tenant", id, ...parts].join(":"),
});

/* Annee simulée : applique la condition du débit (used + montant <= total) en une seule opération. */
function fakeAnnee(total) {
  const doc = { total, used: 0, filters: [] };
  doc.model = {
    updateOne: async (filter, update) => {
      doc.filters.push(filter);
      const amount = filter.$expr.$lte[0].$add[1];
      if (doc.used + amount > doc.total) return { modifiedCount: 0 };
      doc.used += update.$inc["aiCredits.used"];
      return { modifiedCount: 1 };
    },
  };
  return doc;
}

const CONTEXT = {
  date: "21/12/2026", company: "Boutique Test", plan: "PREMIUM", unavailable: [],
  sections: { ventes: { months: [
    { month: "2026-10", USD: { revenue: 1000, count: 10 } },
    { month: "2026-11", USD: { revenue: 1200, count: 12 } },
    { month: "2026-12", USD: { revenue: 300, count: 3 } },
  ], pending: [] } },
};

function app({ total = 100, remaining, redis = null, tenantId = TENANT } = {}) {
  const annee = fakeAnnee(total);
  const load = loader({
    "@/lib/cache/redis": redisStub(redis),
    "@/lib/models/Annee": { __esModule: true, default: annee.model },
    "@/lib/utils/db": { __esModule: true, default: async () => {} },
    "next/cache": { revalidatePath: () => {} },
    "@/lib/advisor/context": { buildAdvisorContext: async () => CONTEXT },
    "@/lib/advisor/access": {
      checkAdvisorAccess: async () => {
        const left = remaining ?? annee.total - annee.used;
        return { ok: true, tenantId, anneeId: ANNEE, credits: { total: annee.total, used: annee.used, remaining: left } };
      },
    },
  });
  return { annee, load, actions: load("actions/advisor.actions") };
}

const good = JSON.stringify({ recommandations: [{ titre: "Titre", faits: ["ventes_variation_usd"], action: "Faire X", impact: "Mieux", priorite: "haute" }] });
const invented = good.replace("ventes_variation_usd", "chiffre_invente");
const answer = (text) => ({ ok: true, json: async () => ({ choices: [{ message: { content: text } }] }) });
const failure = { ok: false, json: async () => ({}) };

/* fetch simulé : une réponse par appel, la dernière se répète. */
function network(...replies) {
  const calls = [];
  globalThis.fetch = async (_url, init) => {
    calls.push({ body: JSON.parse(init.body), signal: init.signal });
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)];
    return typeof reply === "function" ? reply(init) : reply;
  };
  return calls;
}

const saved = { fetch: globalThis.fetch, setTimeout: globalThis.setTimeout, env: { ...process.env }, error: console.error };
beforeEach(() => {
  for (const k of Object.keys(process.env)) if (k.startsWith("AI_") || k === "OPENROUTER_API_KEY") delete process.env[k];
  process.env.OPENROUTER_API_KEY = "cle-de-test";
  // Les attentes (nouvel essai, délais) sont raccourcies.
  globalThis.setTimeout = (fn, ms) => saved.setTimeout(fn, ms >= 100 ? 5 : ms);
  console.error = () => {};
});
afterEach(() => {
  globalThis.fetch = saved.fetch;
  globalThis.setTimeout = saved.setTimeout;
  console.error = saved.error;
  process.env = { ...saved.env };
});

test("réponse correcte : débit après succès, puis cache sans appel ni débit", async () => {
  const { actions, annee } = app();
  const calls = network(answer(good));
  const first = await actions.getRecommendations("marketing");
  assert.equal(first.success, true);
  assert.equal(first.data.cached, false);
  assert.equal(annee.used, 5);
  const second = await actions.getRecommendations("marketing");
  assert.equal(second.data.cached, true);
  assert.equal(calls.length, 1);
  assert.equal(annee.used, 5);
});

test("JSON invalide puis correct ; chiffre cité inexistant rejeté", async () => {
  const a = app();
  let calls = network(answer("pas du json"), answer(good));
  assert.equal((await a.actions.getRecommendations("marketing")).success, true);
  assert.equal(calls.length, 2);
  assert.equal(a.annee.used, 5);

  const b = app();
  calls = network(answer(invented));
  assert.equal((await b.actions.getRecommendations("marketing")).success, false);
  assert.equal(calls.length, 2);
  assert.equal(b.annee.used, 0);
});

test("panne : la demande porte le modèle de repli, un nouvel essai réussit", async () => {
  const { actions, annee } = app();
  const calls = network(failure, answer("Réponse"));
  const r = await actions.sendChatMessage("marketing", "Bonjour", [], randomUUID());
  assert.equal(r.data.reply, "Réponse");
  assert.equal(calls.length, 2);
  // Le basculement vers le repli est fait par OpenRouter à partir de « models ».
  assert.deepEqual(calls[0].body.models, ["z-ai/glm-5.3-flash", "deepseek/deepseek-v4-flash"]);
  assert.equal(annee.used, 2);
});

test("délai dépassé : message clair, aucun débit", async () => {
  const { actions, annee } = app();
  const calls = network((init) => new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(new Error("abort")))));
  const r = await actions.generateEnrichedDossier(randomUUID());
  assert.equal(r.success, false);
  assert.match(r.message, /indisponible/);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.signal.aborted));
  assert.equal(annee.used, 0);
});

test("clé absente ou crédits insuffisants : aucun appel, aucun débit", async () => {
  const calls = network(answer(good));
  delete process.env.OPENROUTER_API_KEY;
  const a = app();
  assert.match((await a.actions.sendChatMessage("marketing", "Bonjour", [], randomUUID())).message, /non configuré/);
  process.env.OPENROUTER_API_KEY = "cle-de-test";
  const b = app({ total: 4 });
  assert.match((await b.actions.getRecommendations("marketing")).message, /insuffisants/);
  assert.equal(calls.length, 0);
  assert.equal(a.annee.used + b.annee.used, 0);
});

test("deux demandes simultanées ne dépassent jamais le solde", async () => {
  const { actions, annee } = app({ total: 2 });
  network(answer("Réponse"));
  const results = await Promise.all([1, 2].map(() => actions.sendChatMessage("marketing", "Bonjour", [], randomUUID())));
  assert.equal(results.filter((r) => r.success).length, 1);
  assert.equal(annee.used, 2);
  assert.ok(annee.filters.every((f) => f.tenantId === TENANT && f._id === ANNEE && f.status === "ACTIVE"));
});

test("le débit refuse un montant nul, négatif ou fractionnaire", async () => {
  const { load, annee } = app();
  const { debitCredits } = load("lib/advisor/credits");
  for (const amount of [0, -50, 1.5, Number.NaN]) assert.equal(await debitCredits(TENANT, ANNEE, amount), false);
  assert.equal(annee.filters.length, 0);
  assert.ok(!readFileSync(path.join(ROOT, "src/actions/credits.actions.ts"), "utf8").includes("deductCredits"));
});

for (const [name, makeRedis] of [["mémoire", () => null], ["Redis", fakeRedis]]) {
  test(`plafond quotidien atteint (${name}) : ni appel ni débit, remis à zéro le lendemain à Kinshasa`, async () => {
    process.env.AI_DAILY_LIMIT = "1";
    const { actions, annee, load } = app({ redis: makeRedis() });
    const calls = network(answer("Réponse"));
    assert.equal((await actions.sendChatMessage("marketing", "Un", [], randomUUID())).success, true);
    assert.match((await actions.sendChatMessage("marketing", "Deux", [], randomUUID())).message, /Limite quotidienne/);
    assert.equal(calls.length, 1);
    assert.equal(annee.used, 2);
    const { takeDailyCall, kinshasaDay } = load("lib/advisor/cache");
    const late = Date.parse("2030-01-01T23:30:00Z");
    assert.equal(kinshasaDay(late), "2030-01-02");
    assert.equal(await takeDailyCall(TENANT, 1, late), true);
  });
}

test("Redis : cache et compteur partagés entre instances, avec expiration", async () => {
  const redis = fakeRedis();
  const first = app({ redis });
  const calls = network(answer(good));
  await first.actions.getRecommendations("marketing");
  const second = app({ redis }); // démarrage à froid : mémoire vide
  assert.equal((await second.actions.getRecommendations("marketing")).data.cached, true);
  assert.equal(calls.length, 1);
  assert.equal(second.annee.used, 0);
  const keys = [...redis.store.keys()];
  assert.ok(keys.every((k) => k.startsWith(`teka:test:persist:tenant:${TENANT}:advisor:`)));
  assert.equal(redis.ttl.get(keys.find((k) => k.endsWith("reco:marketing"))), 6 * 3600);
  assert.equal(redis.ttl.get(keys.find((k) => k.endsWith("context:marketing"))), 600);
  assert.equal(redis.ttl.get(keys.find((k) => k.includes(":calls:"))), 48 * 3600);
});

test("Redis en erreur ou muet : repli sur la mémoire, sans exception", async () => {
  for (const answerOf of [() => Promise.reject(new Error("panne")), () => new Promise(() => {})]) {
    const broken = { get: answerOf, set: answerOf, multi: () => { const c = { incr: () => c, expire: () => c, exec: answerOf }; return c; } };
    const { actions } = app({ redis: broken });
    const calls = network(answer(good));
    assert.equal((await actions.getRecommendations("marketing")).success, true);
    assert.equal((await actions.getRecommendations("marketing")).data.cached, true);
    assert.equal(calls.length, 1);
  }
});

test("promotions : une devise en échec n'empêche pas l'autre", async () => {
  const load = loader({
    "@/lib/promotions/recommendations.server": {
      getPromotionRecommendations: async (_tenant, currency) => {
        if (currency === "USD") throw new Error("panne");
        return { recommendations: [{ segmentLabel: "Fidèles", kindLabel: "Relance", reason: "Raison", audience: { count: 4 } }] };
      },
    },
  });
  const { readPromotionRecommendations } = load("lib/advisor/promotions-bridge");
  assert.deepEqual(await readPromotionRecommendations(TENANT), [{ currency: "CDF", segment: "Fidèles", title: "Relance", detail: "Raison", customers: 4 }]);
});

/* Réponse retenue jusqu'à release() : garantit que les demandes se chevauchent. */
function held(text) {
  let release;
  const gate = new Promise((r) => { release = r; });
  return { reply: () => gate.then(() => answer(text)), release };
}
const tick = () => new Promise((r) => saved.setTimeout(r, 20));

for (const [name, makeRedis] of [["mémoire", () => null], ["Redis", fakeRedis]]) {
  test(`idempotence (${name}) : demandes simultanées identiques = un appel et un débit`, async () => {
    const { actions, annee } = app({ redis: makeRedis() });
    const id = randomUUID();
    const demands = [
      [() => actions.sendChatMessage("marketing", "Bonjour", [], id), "Réponse", 2],
      [() => actions.getRecommendations("marketing", true), good, 5],
      [() => actions.generateEnrichedDossier(id), "Dossier", 10],
    ];
    let used = 0;
    for (const [ask, text, cost] of demands) {
      const model = held(text);
      const calls = network(model.reply);
      const both = [ask(), ask()];
      await tick();
      model.release();
      const [a, b] = await Promise.all(both);
      used += cost;
      assert.equal(a.success && b.success, true);
      assert.equal(calls.length, 1);
      assert.equal(annee.used, used);
    }
  });

  test(`idempotence (${name}) : rejouée après succès, même réponse sans appel ni débit, même sans solde`, async () => {
    const { actions, annee } = app({ total: 2, redis: makeRedis() });
    const calls = network(answer("Réponse"));
    const id = randomUUID();
    const first = await actions.sendChatMessage("marketing", "Bonjour", [], id);
    const replay = await actions.sendChatMessage("marketing", "Bonjour", [], id.toUpperCase());
    assert.deepEqual(replay, first);
    assert.equal(calls.length, 1);
    assert.equal(annee.used, 2);
  });

  test(`idempotence (${name}) : après un échec, le nouvel essai s'exécute et un seul débit`, async () => {
    const { actions, annee } = app({ redis: makeRedis() });
    const calls = network(failure, failure, answer("Réponse"));
    const id = randomUUID();
    assert.equal((await actions.sendChatMessage("marketing", "Bonjour", [], id)).success, false);
    assert.equal(calls.length, 2);
    assert.equal((await actions.sendChatMessage("marketing", "Bonjour", [], id)).success, true);
    assert.equal(calls.length, 3);
    assert.equal(annee.used, 2);
  });
}

test("idempotence : identifiant invalide refusé, sans appel ni débit", async () => {
  const { actions, annee } = app();
  const calls = network(answer("Réponse"));
  for (const id of [undefined, "", "abc", `${randomUUID()}x`, "../".repeat(12), "0".repeat(36), { id: 1 }]) {
    assert.match((await actions.sendChatMessage("marketing", "Bonjour", [], id)).message, /Demande invalide/);
    assert.match((await actions.generateEnrichedDossier(id)).message, /Demande invalide/);
  }
  assert.equal(calls.length, 0);
  assert.equal(annee.used, 0);
});

test("idempotence : entre instances, « déjà en cours » puis résultat partagé", async () => {
  const redis = fakeRedis();
  const first = app({ redis });
  const second = app({ redis });
  const id = randomUUID();
  const model = held("Réponse");
  const calls = network(model.reply);
  const running = first.actions.sendChatMessage("marketing", "Bonjour", [], id);
  await tick();
  assert.match((await second.actions.sendChatMessage("marketing", "Bonjour", [], id)).message, /déjà en cours/);
  const lock = [...redis.store.keys()].find((k) => k.endsWith(":lock"));
  assert.equal(redis.ttl.get(lock), 150);
  model.release();
  assert.equal((await running).success, true);
  assert.equal(redis.store.has(lock), false);
  assert.equal((await second.actions.sendChatMessage("marketing", "Bonjour", [], id)).data.reply, "Réponse");
  assert.equal(calls.length, 1);
  assert.equal(first.annee.used + second.annee.used, 2);
});

test("idempotence : le même identifiant ne traverse pas deux tenants", async () => {
  const redis = fakeRedis();
  const a = app({ redis });
  const b = app({ redis, tenantId: "c".repeat(24) });
  const calls = network(answer("Réponse A"), answer("Réponse B"));
  const id = randomUUID();
  assert.equal((await a.actions.sendChatMessage("marketing", "Bonjour", [], id)).data.reply, "Réponse A");
  assert.equal((await b.actions.sendChatMessage("marketing", "Bonjour", [], id)).data.reply, "Réponse B");
  assert.equal(calls.length, 2);
  assert.equal(a.annee.used, 2);
  assert.equal(b.annee.used, 2);
});
