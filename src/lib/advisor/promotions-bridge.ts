import type { AdvisorSections } from "./format";

/*
 * Pont vers le moteur déterministe de recommandations de promotions (autre agent, en construction) :
 * `getPromotionRecommendations(tenantId, currency)` dans src/lib/promotions/recommendations.server.ts.
 * Import défensif : module absent ou en erreur = section vide, sans planter. Si le module n'existe pas encore au
 * moment de la compilation, remplacez simplement le corps de `loadEngine` par `return null`.
 * Les champs sont lus de façon tolérante (la forme exacte n'est pas figée) ; rien n'est calculé ici.
 */

type Engine = (tenantId: string, currency: "USD" | "CDF") => Promise<unknown>;

async function loadEngine(): Promise<Engine | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore le module peut ne pas encore exister
    const mod = (await import("@/lib/promotions/recommendations.server")) as { getPromotionRecommendations?: Engine };
    return typeof mod.getPromotionRecommendations === "function" ? mod.getPromotionRecommendations : null;
  } catch {
    return null;
  }
}

const str = (...vals: unknown[]): string => vals.find((v): v is string => typeof v === "string" && v.trim() !== "") ?? "";
const nbr = (...vals: unknown[]): number | null => vals.find((v): v is number => typeof v === "number" && Number.isFinite(v)) ?? null;

export async function readPromotionRecommendations(tenantId: string): Promise<NonNullable<AdvisorSections["recoPromotions"]>> {
  const engine = await loadEngine();
  if (!engine) return [];
  const out: NonNullable<AdvisorSections["recoPromotions"]> = [];
  for (const currency of ["USD", "CDF"] as const) {
    try {
      const raw = await engine(tenantId, currency);
      const items = Array.isArray(raw) ? raw : Array.isArray((raw as { recommendations?: unknown })?.recommendations) ? (raw as { recommendations: unknown[] }).recommendations : [];
      for (const it of items.slice(0, 6)) {
        if (!it || typeof it !== "object") continue;
        const r = it as Record<string, unknown>;
        out.push({
          currency,
          segment: str(r.segment, r.segmentName, r.segmentLabel) || "Segment",
          title: str(r.title, r.titre, r.label, r.name, r.promotion, r.type) || "Promotion",
          detail: str(r.reason, r.raison, r.description, r.message, r.rationale),
          customers: nbr(r.customerCount, r.clientCount, r.count, r.customers, r.clients),
        });
      }
    } catch {
      /* une devise en échec n'empêche pas l'autre */
    }
  }
  return out;
}
