import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

// Charge les modules TS purs du Conseiller (sans Mongoose) en les transpilant à la volée.
const require = createRequire(import.meta.url);
const ROOT = path.resolve(new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const cache = {};
function resolveTs(from, id) {
  const base = id.startsWith("@/") ? path.join(ROOT, "src", id.slice(2)) : path.resolve(path.dirname(from), id);
  return base.endsWith(".ts") ? base : `${base}.ts`;
}
function load(file) {
  if (cache[file]) return cache[file];
  const exports = {};
  cache[file] = exports;
  const js = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const shim = (id) => (id.startsWith("@/") || id.startsWith(".") ? load(resolveTs(file, id)) : require(id));
  vm.runInThisContext(`(function(require, exports) { ${js}\n })`)(shim, exports);
  return exports;
}
const adv = (name) => load(path.join(ROOT, "src/lib/advisor", `${name}.ts`));
const { ADVISOR_ROLES, getAdvisorRole } = adv("roles");
const { loadPlaybook, playbookVariables } = adv("playbooks");
const { parseRecommendations } = adv("recommendations");
const { buildFormattedContext, scrubPII, clientLabel } = adv("format");
const { DEFAULT_CREDIT_PARAMS } = load(path.join(ROOT, "src/lib/credit/params.ts"));

test("chaque rôle a un playbook qui se charge, sans variable non remplacée", () => {
  assert.ok(ADVISOR_ROLES.length >= 3);
  for (const role of ADVISOR_ROLES) {
    assert.ok(existsSync(path.join(ROOT, "src/lib/advisor/playbooks", `${role.id}.md`)), role.id);
    const text = loadPlaybook(role.id);
    assert.ok(text.length > 500, role.id);
    assert.ok(!text.includes("{{"), `${role.id} : variable non remplacée`);
    assert.match(text, /ne calcules jamais/i);
    assert.match(text, /Exemple/);
  }
  assert.equal(getAdvisorRole("inconnu"), null);
});

test("les seuils du playbook financier viennent de params.ts", () => {
  const v = playbookVariables();
  const fin = loadPlaybook("financier");
  assert.equal(v.capacityRatePct, "50 %");
  assert.ok(fin.includes(v.collateralCoveragePct) && fin.includes(v.monthlyRatePct));
  assert.equal(v.minMonths, String(DEFAULT_CREDIT_PARAMS.minMonthsHistory));
  // Avec d'autres paramètres, les valeurs suivent.
  const other = playbookVariables({ ...DEFAULT_CREDIT_PARAMS, capacityRate: 0.4 });
  assert.equal(other.capacityRatePct, "40 %");
});

const texts = { ventes_variation_usd: "Variation 2026-10 → 2026-11 en USD : +12 %", stock_ruptures: "Ruptures : Farine" };
const json = (items) => JSON.stringify({ recommandations: items });
const rec = (faits) => ({ titre: "Titre", faits, action: "Faire X", impact: "Mieux", priorite: "haute" });

test("une recommandation qui cite un identifiant inconnu est rejetée", () => {
  const ok = parseRecommendations(json([rec(["ventes_variation_usd"]), rec(["chiffre_invente"]), rec([])]), texts);
  assert.equal(ok.recommendations.length, 1);
  assert.equal(ok.rejected, 2);
  assert.deepEqual(ok.recommendations[0].chiffres, [texts.ventes_variation_usd]);
  assert.equal(parseRecommendations(json([rec(["chiffre_invente"])]), texts), null);
  assert.equal(parseRecommendations("pas du json", texts), null);
  assert.equal(parseRecommendations(`Voici :\n${json([rec(["[stock_ruptures]"])])}`, texts).recommendations.length, 1);
});

test("le contexte : un total par devise, aucun téléphone ni e-mail, identifiants présents", () => {
  const ctx = {
    date: "21/12/2026", company: "Boutique Test", plan: "PREMIUM", unavailable: [],
    sections: {
      ventes: {
        months: [
          { month: "2026-10", USD: { revenue: 1000, count: 10 }, CDF: { revenue: 2500000, count: 8 } },
          { month: "2026-11", USD: { revenue: 1200, count: 12 }, CDF: { revenue: 2000000, count: 7 } },
          { month: "2026-12", USD: { revenue: 300, count: 3 } },
        ],
        pending: [],
      },
      articles: { top: [{ name: "Savon 0812345678 marie@test.cd", currency: "USD", revenue: 500, qty: 40 }], noSale: [] },
      clients: {
        total: 50, newLast30: 4,
        segments: [{ currency: "USD", segment: "À risque", count: 6, revenue: 800 }],
        atRisk: [{ name: "Marie Kabongo +243 812 345 678", currency: "USD", revenue: 480, orders: 6, daysSinceLast: 71 }],
        top: [],
      },
    },
  };
  const { text, ids, texts: t } = buildFormattedContext(ctx, getAdvisorRole("marketing"));
  assert.ok(!/@/.test(text), "e-mail");
  assert.ok(!/\+?\d[\d\s]{8,}\d/.test(text.replace(/\d[\d\s]*\d,\d{2} USD|\d[\d\s]* CDF/g, "")), "téléphone");
  assert.ok(text.includes("Marie K."));
  assert.ok(ids.includes("ventes_2026-11_usd") && ids.includes("ventes_2026-11_cdf") && ids.includes("ventes_variation_usd"));
  assert.match(t["ventes_variation_usd"], /\+20 %/);
  // Un total par devise : jamais de somme USD + CDF.
  for (const line of text.split("\n")) assert.ok(!(/USD/.test(line) && /CDF/.test(line) && /ventes_/.test(line)), line);
  assert.equal(scrubPII("écrire à a@b.cd ou +243 812 345 678").includes("@"), false);
  assert.equal(clientLabel("Jean-Pierre Mukendi 0991234567"), "Jean-Pierre M.");
});
