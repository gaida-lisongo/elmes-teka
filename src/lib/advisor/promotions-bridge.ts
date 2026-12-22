import { getPromotionRecommendations } from "@/lib/promotions/recommendations.server";
import type { AdvisorSections } from "./format";

/*
 * Pont vers le moteur déterministe de recommandations de promotions (lib/promotions). Rien n'est calculé ici.
 * Une devise en échec n'empêche pas l'autre ; jamais de somme USD + CDF.
 */
export async function readPromotionRecommendations(tenantId: string): Promise<NonNullable<AdvisorSections["recoPromotions"]>> {
  const out: NonNullable<AdvisorSections["recoPromotions"]> = [];
  for (const currency of ["USD", "CDF"] as const) {
    try {
      const { recommendations } = await getPromotionRecommendations(tenantId, currency);
      for (const r of recommendations.slice(0, 6)) {
        out.push({ currency, segment: r.segmentLabel, title: r.kindLabel, detail: r.reason, customers: r.audience.count });
      }
    } catch {
      /* cette devise est ignorée */
    }
  }
  return out;
}
