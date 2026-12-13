import { cookies, headers } from "next/headers";
import type { ITenantMarketing } from "@/lib/models/User";

/*
 * Contexte navigateur de la requête en cours, pour Meta (Conversions API).
 * - _fbp / _fbc : cookies posés par le pixel Meta ;
 * - et_attr : cookie posé par MetaPixel à l'arrivée depuis une publicité (UTM, fbclid, page d'arrivée).
 * À appeler dans une Server Action ou un Route Handler (lecture des cookies et en-têtes).
 */

export const ATTRIBUTION_COOKIE = "et_attr";

const short = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined);

type Attribution = {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  fbclid?: string;
  landingUrl?: string;
  ts?: number;
};

function readAttribution(raw?: string): Attribution {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as Record<string, unknown>;
    return {
      utmSource: short(parsed.s, 100),
      utmMedium: short(parsed.m, 100),
      utmCampaign: short(parsed.c, 150),
      utmContent: short(parsed.t, 150),
      fbclid: short(parsed.f, 500),
      landingUrl: short(parsed.u, 500),
      ts: typeof parsed.ts === "number" ? parsed.ts : undefined,
    };
  } catch {
    return {};
  }
}

export async function getMetaRequestContext(): Promise<ITenantMarketing> {
  const [h, jar] = await Promise.all([headers(), cookies()]);
  const attribution = readAttribution(jar.get(ATTRIBUTION_COOKIE)?.value);
  const fbc = jar.get("_fbc")?.value ?? (attribution.fbclid ? `fb.1.${attribution.ts ?? Date.now()}.${attribution.fbclid}` : undefined);

  return {
    fbp: short(jar.get("_fbp")?.value, 200),
    fbc: short(fbc, 600),
    ip: short((h.get("x-forwarded-for") ?? "").split(",")[0], 64),
    userAgent: short(h.get("user-agent"), 400),
    utmSource: attribution.utmSource,
    utmMedium: attribution.utmMedium,
    utmCampaign: attribution.utmCampaign,
    utmContent: attribution.utmContent,
    landingUrl: attribution.landingUrl,
    updatedAt: new Date(),
  };
}

/** Fusionne le nouveau contexte avec l'ancien : une valeur absente ne remplace jamais une valeur connue. */
export function mergeMarketing(previous: ITenantMarketing | undefined, next: ITenantMarketing): ITenantMarketing {
  const merged: ITenantMarketing = { ...(previous ?? {}) };
  for (const [key, value] of Object.entries(next) as Array<[keyof ITenantMarketing, ITenantMarketing[keyof ITenantMarketing]]>) {
    if (value !== undefined && value !== "") (merged as Record<string, unknown>)[key] = value;
  }
  return merged;
}
