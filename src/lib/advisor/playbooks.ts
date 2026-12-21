import { readFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_CREDIT_PARAMS, type CreditParams } from "@/lib/credit/params";

/*
 * Playbooks (skills métier) des rôles du Conseiller : fichiers versionnés dans src/lib/advisor/playbooks/.
 * Chargés côté serveur et injectés dans la consigne système. Les seuils viennent de src/lib/credit/params.ts
 * (placeholders {{…}}) : jamais recopiés en dur. Le fichier next.config.ts embarque ce dossier dans la fonction serveur.
 */

const DIR = path.join(process.cwd(), "src", "lib", "advisor", "playbooks");
const pct = (v: number) => `${Math.round(v * 1000) / 10} %`.replace(".", ",");

export function playbookVariables(p: CreditParams = DEFAULT_CREDIT_PARAMS): Record<string, string> {
  return {
    capacityRatePct: pct(p.capacityRate),
    unforeseenPct: pct(p.householdUnforeseenRate),
    minMonths: String(p.minMonthsHistory),
    concordancePct: pct(p.concordanceTolerance),
    collateralCoveragePct: pct(p.collateralCoverage),
    monthlyRatePct: pct(p.loan.monthlyRate),
    durationMonths: String(p.loan.durationMonths),
    liquidityMinPct: pct(p.thresholds.liquidityMin),
    independenceMinPct: pct(p.thresholds.independenceMin),
    stockRotationMaxDays: `${p.thresholds.stockRotationMaxDays} jours`,
    grossMarginMinPct: pct(p.thresholds.grossMarginMin),
    netMarginMinPct: pct(p.thresholds.netMarginMin),
    haircutStockPct: pct(p.haircuts.stock),
    haircutCashPct: pct(p.haircuts.cash),
    haircutSavingsPct: pct(p.haircuts.savings),
  };
}

/** Remplace les {{variables}} ; une variable inconnue est une erreur (un playbook ne doit jamais partir avec un trou). */
export function renderPlaybook(source: string, vars: Record<string, string>): string {
  return source.replace(/\{\{(\w+)\}\}/g, (_m, name: string) => {
    if (!Object.hasOwn(vars, name)) throw new Error(`Variable de playbook inconnue : ${name}`);
    return vars[name];
  });
}

const cache = new Map<string, string>();

/** Playbook d'un rôle précédé du playbook commun. Lève une erreur si un fichier manque (testé). */
export function loadPlaybook(roleId: string): string {
  if (!/^[a-z0-9_-]+$/.test(roleId)) throw new Error("Rôle invalide.");
  const hit = cache.get(roleId);
  if (hit) return hit;
  const vars = playbookVariables();
  const text = ["commun", roleId]
    .map((name) => renderPlaybook(readFileSync(path.join(DIR, `${name}.md`), "utf8"), vars))
    .join("\n\n");
  cache.set(roleId, text);
  return text;
}
