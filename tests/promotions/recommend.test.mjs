import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const cache = {};
function load(relative) {
  if (cache[relative]) return cache[relative];
  const exports = {};
  cache[relative] = exports;
  const source = readFileSync(new URL(relative, import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const shim = (id) => {
    if (id === "@/lib/business/rules") return load("../../src/lib/business/rules.ts");
    if (id === "@/lib/mining/rfm-score") return load("../../src/lib/mining/rfm-score.ts");
    return require(id);
  };
  vm.runInThisContext(`(function(require, exports) { ${js}\n })`)(shim, exports);
  return exports;
}
const e = load("../../src/lib/promotions/recommend.ts");

const NOW = new Date("2026-12-20T10:00:00.000Z");
const daysAgo = (d) => new Date(NOW.getTime() - d * 86_400_000).toISOString();
let n = 0;
const client = (over) => ({ clientId: `c${String(++n).padStart(3, "0")}`, name: `Client ${n}`, scoreR: 3, scoreF: 2, scoreM: 2, segment: "Potentiels", totalRevenue: 100, orderCount: 2, lastOrderDate: daysAgo(10), ...over });
const many = (k, over) => Array.from({ length: k }, () => client(over));

function base() {
  n = 0;
  return [
    ...many(5, { segment: "Champions", scoreR: 3, scoreF: 3, scoreM: 3, totalRevenue: 400, orderCount: 8, lastOrderDate: daysAgo(5) }),
    ...many(14, { segment: "À risque", scoreR: 1, scoreF: 2, scoreM: 3, totalRevenue: 85, orderCount: 2, lastOrderDate: daysAgo(70) }),
    ...many(4, { segment: "Potentiels", scoreR: 3, scoreF: 1, scoreM: 2, totalRevenue: 30, orderCount: 1, lastOrderDate: daysAgo(12) }),
  ];
}

test("clients à risque et gros acheteurs : offre de reconquête, avec la phrase chiffrée", () => {
  const r = e.recommendPromotions({ currency: "USD", now: NOW, rfm: base() });
  assert.equal(r.status, "ok");
  const reco = r.recommendations.find((x) => x.kind === "RECONQUETE");
  assert.ok(reco);
  assert.equal(reco.audience.count, 14);
  assert.equal(reco.audience.clients.length, 14);
  assert.match(reco.reason, /14 clients/);
  assert.match(reco.reason, /70 jours/);
  assert.match(reco.reason, /85\u00A0USD/);
  assert.match(reco.impact.sentence, /20 % reviennent \(3 clients\)/);
});

test("nouveaux clients : incitation à la 2e commande ; fidèles : récompense sans remise forte", () => {
  const r = e.recommendPromotions({ currency: "USD", now: NOW, rfm: base() });
  assert.ok(r.recommendations.find((x) => x.kind === "SECONDE_COMMANDE"));
  const loyal = r.recommendations.find((x) => x.kind === "FIDELITE");
  assert.ok(loyal);
  assert.ok(loyal.params.reductionPct <= 5);
});

test("la remise est bornée par la marge connue", () => {
  const r = e.recommendPromotions({ currency: "USD", now: NOW, rfm: base(), marginPct: 8 });
  for (const x of r.recommendations) assert.ok(x.params.reductionPct <= Math.floor(8 * e.MARGIN_SHARE_MAX), `${x.kind} ${x.params.reductionPct}`);
  assert.equal(e.boundedDiscount(10, 8), 4);
  assert.equal(e.boundedDiscount(10, 0), 0);
  assert.equal(e.boundedDiscount(10, null), 10);
  const known = e.recommendPromotions({ currency: "USD", now: NOW, rfm: base(), marginPct: 40 }).recommendations.find((x) => x.kind === "RECONQUETE");
  assert.ok(known.breakEven);
});

test("déstockage : remise bornée par la marge de l'article", () => {
  const dormantStock = [{ productId: "p1", designation: "Savon", quantity: 40, daysSinceLastSale: 90, unitPrice: 10, unitCost: 9, buyerClientIds: ["c001", "c002", "c003", "c004"] }];
  const r = e.recommendPromotions({ currency: "USD", now: NOW, rfm: base(), dormantStock });
  const liq = r.recommendations.find((x) => x.kind === "LIQUIDATION");
  assert.ok(liq);
  assert.equal(liq.params.reductionPct, 5); // marge 10 % → au plus la moitié
  assert.match(liq.reason, /40 unités de « Savon »/);
});

test("aucune recommandation sous le minimum de clients actifs", () => {
  n = 0;
  const r = e.recommendPromotions({ currency: "USD", now: NOW, rfm: many(9, {}) });
  assert.equal(r.status, "insufficient");
  assert.deepEqual(r.recommendations, []);
  assert.match(r.notice, /9 clients actifs/);
});

test("déterminisme : même entrée, même sortie, même ordre ; 6 recommandations au plus ; pas de téléphone", () => {
  const input = { currency: "USD", now: NOW, rfm: base(), marginPct: 30 };
  const a = e.recommendPromotions(input);
  const b = e.recommendPromotions({ ...input, rfm: [...input.rfm].reverse() });
  assert.deepEqual(a, b);
  assert.ok(a.recommendations.length <= 6);
  assert.ok(a.recommendations.every((x, i) => x.priority === i + 1));
  assert.doesNotMatch(JSON.stringify(a), /phone/i);
});
