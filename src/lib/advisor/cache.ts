/*
 * Caches en mémoire du Conseiller (par instance serveur) : économisent le crédit OpenRouter.
 * - contexte formaté : 10 min par tenant et par rôle ;
 * - recommandations : 6 h par tenant et par rôle (le bouton « Actualiser » force un nouveau calcul) ;
 * - plafond d'appels au modèle par tenant et par jour (heure de Kinshasa).
 * Clés toujours préfixées par le tenantId : aucune fuite possible d'un tenant à l'autre.
 */

export const CONTEXT_TTL_MS = 10 * 60_000;
export const RECOMMENDATIONS_TTL_MS = 6 * 60 * 60_000;
export const DEFAULT_DAILY_CALL_LIMIT = 40;

interface Entry<T> { value: T; at: number }

export class TtlCache<T> {
  private map = new Map<string, Entry<T>>();
  constructor(private ttlMs: number, private maxEntries = 500) {}
  get(key: string, now = Date.now()): { value: T; at: number } | null {
    const e = this.map.get(key);
    if (!e) return null;
    if (now - e.at > this.ttlMs) { this.map.delete(key); return null; }
    return e;
  }
  set(key: string, value: T, now = Date.now()): void {
    if (this.map.size >= this.maxEntries) this.map.delete(this.map.keys().next().value as string);
    this.map.set(key, { value, at: now });
  }
  delete(key: string): void { this.map.delete(key); }
}

export const tenantKey = (tenantId: string, roleId: string) => `${tenantId}:${roleId}`;

/** Jour calendaire à Kinshasa (UTC+1, sans heure d'été). */
export function kinshasaDay(now = Date.now()): string {
  return new Date(now + 3_600_000).toISOString().slice(0, 10);
}

export function dailyLimit(): number {
  const n = Number(process.env.AI_DAILY_LIMIT);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DEFAULT_DAILY_CALL_LIMIT;
}

const usage = new Map<string, { day: string; count: number }>();

/** Réserve un appel : false si le plafond du jour est atteint. */
export function takeDailyCall(tenantId: string, limit = dailyLimit(), now = Date.now()): boolean {
  const day = kinshasaDay(now);
  const u = usage.get(tenantId);
  if (!u || u.day !== day) { usage.set(tenantId, { day, count: 1 }); return true; }
  if (u.count >= limit) return false;
  u.count += 1;
  return true;
}
