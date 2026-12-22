import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

// Charge un module TypeScript en le transpilant, avec des dépendances fournies à la main.
function load(path, deps = {}) {
  const source = readFileSync(new URL(`../../src/${path}`, import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  const require = (name) => {
    if (!(name in deps)) throw new Error(`Dépendance non fournie : ${name}`);
    return deps[name];
  };
  vm.runInThisContext(`(function(require, exports) { ${js}\n })`)(require, exports);
  return exports;
}

const sharing = load("lib/partners/sharing.ts");
const missions = load("lib/partners/missions.ts", { "./sharing": sharing });

const NOW = new Date("2026-12-22T10:00:00Z");
const P1 = "a".repeat(24), P2 = "b".repeat(24), SHARE = "c".repeat(24), AGENT = "d".repeat(24);
const share = (over = {}) => ({ status: "ACCEPTE", stage: null, expiresAt: new Date("2027-06-01"), revokedAt: null, ...over });

/** Actions réelles, sur une base en mémoire qui applique les filtres reçus. */
function setup({ partnerId, shares = [], agents = [] }) {
  const events = [];
  const match = (doc, filter) => Object.entries(filter).every(([k, v]) => String(doc[k] ?? null) === String(v));
  const chain = (value) => ({ select: () => chain(value), lean: async () => value });
  const write = (doc, update) => {
    Object.assign(doc, update.$set);
    for (const [k, v] of Object.entries(update.$push ?? {})) (doc[k] ??= []).push(v);
  };
  const model = (docs) => ({
    findOne: (f) => chain(docs.find((d) => match(d, f)) ?? null),
    findOneAndUpdate: (f, u) => {
      const doc = docs.find((d) => match(d, f));
      if (doc) write(doc, u);
      return chain(doc ?? null);
    },
    updateOne: async (f, u) => { const doc = docs.find((d) => match(d, f)); if (doc) write(doc, u); },
    create: async (d) => { docs.push(d); return d; },
  });
  const actions = load("actions/partner-missions.actions.ts", {
    "next/cache": { revalidatePath: () => {} },
    mongoose: { Types: { ObjectId: { isValid: (v) => /^[0-9a-f]{24}$/.test(v) } } },
    "@/lib/auth/partner-session": { requirePartnerSession: async () => ({ partnerId, institutionName: "IMF", email: "compte@exemple.test" }) },
    "@/lib/models/FinancingShare": { default: model(shares) },
    "@/lib/models/PartnerAgent": { default: model(agents) },
    "@/lib/partners/missions": missions,
    "@/lib/partners/sharing": sharing,
    "@/lib/utils/db": { default: async () => {} },
    "@/lib/utils/money": { formatAmount: (a, c) => `${a} ${c}` },
    "@/lib/utils/realtime": { publishTenantPartnerEvent: async (...args) => events.push(args) },
  });
  return { actions, events };
}
const pendingShare = () => ({ _id: SHARE, partnerId: P1, tenantId: "T1", status: "EN_ATTENTE", stage: null, durationMonths: 3, expiresAt: null, revokedAt: null, history: [] });

test("étape déduite du statut pour les demandes antérieures au suivi", () => {
  assert.equal(missions.resolveStage(share({ status: "EN_ATTENTE" }), NOW), "NOUVELLE");
  assert.equal(missions.resolveStage(share(), NOW), "ANALYSE");
  assert.equal(missions.resolveStage(share({ status: "REFUSE" }), NOW), "CLOS");
  assert.equal(missions.resolveStage(share({ stage: "VALIDE", status: "REVOQUE" }), NOW), "CLOS");
});

test("transitions autorisées et interdites", () => {
  assert.equal(missions.canTransition(share({ status: "EN_ATTENTE" }), "VALIDE", NOW), true);
  assert.equal(missions.canTransition(share({ stage: "RDV" }), "ANALYSE", NOW), true);
  assert.equal(missions.canTransition(share({ stage: "VALIDE" }), "RDV", NOW), false);
  assert.equal(missions.canTransition(share({ stage: "CLOS" }), "ANALYSE", NOW), false);
  assert.equal(missions.canTransition(share({ stage: "ANALYSE" }), "NOUVELLE", NOW), false);
  assert.equal(missions.canTransition(share({ status: "REVOQUE" }), "VALIDE", NOW), false);
  assert.deepEqual(missions.allowedTargets(share({ stage: "VALIDE", expiresAt: new Date("2026-01-01") }), NOW), ["CLOS"]);
});

test("montant accordé : une seule devise, positif", () => {
  assert.deepEqual(missions.parseApproval({ amount: "1500,50", currency: "USD", durationMonths: "12" }).value, { amount: 1500.5, currency: "USD", durationMonths: 12, note: "" });
  for (const currency of ["", "ALL", "USD+CDF", ["USD", "CDF"]]) assert.equal(missions.parseApproval({ amount: 10, currency, durationMonths: 6 }).ok, false);
  assert.equal(missions.parseApproval({ amount: 0, currency: "CDF", durationMonths: 6 }).ok, false);
  assert.equal(missions.parseApproval({ amount: 10, currency: "CDF", durationMonths: 0 }).ok, false);
});

test("rendez-vous : saisi à l'heure de Kinshasa, jamais dans le passé", () => {
  const ok = missions.parseRendezVous({ date: "2026-12-23", time: "09:30", mode: "AGENCE", place: "Gombe" }, NOW);
  assert.equal(ok.value.at.toISOString(), "2026-12-23T08:30:00.000Z");
  assert.equal(missions.parseRendezVous({ date: "2026-12-21", time: "09:30", mode: "AGENCE", place: "x" }, NOW).ok, false);
  assert.equal(missions.parseRendezVous({ date: "2027-02-30", time: "09:30", mode: "AGENCE", place: "x" }, NOW).ok, false);
  assert.equal(missions.parseRendezVous({ date: "2027-01-10", time: "09:30", mode: "AGENCE", place: " " }, NOW).ok, false);
});

test("un autre partenaire ne peut ni voir ni déplacer la demande", async () => {
  const doc = pendingShare();
  const { actions, events } = setup({ partnerId: P2, shares: [doc] });
  assert.equal((await actions.moveMission(SHARE, "ANALYSE")).success, false);
  assert.equal((await actions.validateDossier(SHARE, { amount: 100, currency: "USD", durationMonths: 6 })).success, false);
  assert.equal((await actions.assignAgent(SHARE, "")).success, false);
  assert.equal(doc.status, "EN_ATTENTE");
  assert.equal(doc.history.length, 0);
  assert.equal(events.length, 0);
});

test("valider une demande en attente ouvre le partage comme une acceptation, et l'historise", async () => {
  const doc = pendingShare();
  const { actions, events } = setup({ partnerId: P1, shares: [doc] });
  const res = await actions.validateDossier(SHARE, { amount: 800, currency: "CDF", durationMonths: 6 });
  assert.equal(res.success, true);
  assert.equal(doc.status, "ACCEPTE");
  assert.equal(doc.stage, "VALIDE");
  assert.equal(doc.expiresAt.getTime(), sharing.addMonths(doc.respondedAt, 3).getTime());
  assert.equal(doc.approval.currency, "CDF");
  assert.match(doc.history[0].label, /800 CDF/);
  assert.equal(events[0][1], "share-responded");
});

test("refuser une demande en attente n'ouvre aucun accès", async () => {
  const doc = pendingShare();
  const { actions } = setup({ partnerId: P1, shares: [doc] });
  await actions.moveMission(SHARE, "CLOS");
  assert.equal(doc.status, "REFUSE");
  assert.equal(doc.expiresAt, null);
});

test("assigner l'agent d'un autre partenaire, ou un agent désactivé, est refusé", async () => {
  for (const agent of [{ _id: AGENT, partnerId: P2, fullName: "X", active: true }, { _id: AGENT, partnerId: P1, fullName: "X", active: false }]) {
    const doc = { ...pendingShare(), status: "ACCEPTE", expiresAt: new Date("2099-01-01") };
    const { actions } = setup({ partnerId: P1, shares: [doc], agents: [agent] });
    assert.equal((await actions.assignAgent(SHARE, AGENT)).success, false);
    assert.equal(doc.agentId, undefined);
  }
  const doc = { ...pendingShare() };
  const { actions } = setup({ partnerId: P1, shares: [doc], agents: [{ _id: AGENT, partnerId: P1, fullName: "Agent", active: true }] });
  assert.equal((await actions.assignAgent(SHARE, AGENT)).success, true);
  assert.equal(doc.agentId, AGENT);
});
