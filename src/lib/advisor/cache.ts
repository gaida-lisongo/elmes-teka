import { BUSINESS_UTC_OFFSET_MINUTES } from "@/lib/business/rules";
import { NAMESPACE, getRedis, persistentTenantKey } from "@/lib/cache/redis";

/*
 * Caches et plafond du Conseiller : économisent le crédit OpenRouter. Partagés entre instances par le Redis
 * Upstash du projet ; sans Redis ou s'il répond mal, repli sur la mémoire de l'instance, jamais d'exception.
 * - contexte formaté : 10 min par tenant et par rôle ;
 * - recommandations : 6 h par tenant et par rôle (le bouton « Actualiser » force un nouveau calcul) ;
 * - plafond d'appels au modèle par tenant et par jour (heure de Kinshasa).
 * Clés toujours bâties avec le tenantId : aucune fuite possible d'un tenant à l'autre.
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

/** Au-delà, Redis est considéré en panne : le conseiller n'attend pas. */
export const REDIS_TIMEOUT_MS = 1_500;
/** Le compteur porte le jour dans sa clé : l'expiration ne sert qu'à le nettoyer. */
const COUNTER_TTL_SECONDS = 48 * 60 * 60;

export async function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Redis trop lent")), REDIS_TIMEOUT_MS); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

const redisKey = (tenantId: string, ...parts: string[]) => NAMESPACE + persistentTenantKey(tenantId, "advisor", ...parts);

/** Cache par tenant et par rôle : Redis d'abord, mémoire en repli. La valeur doit être du JSON simple. */
export class SharedCache<T> {
  private memory: TtlCache<T>;
  constructor(private name: string, private ttlMs: number) {
    this.memory = new TtlCache<T>(ttlMs);
  }

  async get(tenantId: string, roleId: string, now = Date.now()): Promise<{ value: T; at: number } | null> {
    try {
      const redis = getRedis();
      if (redis) {
        const raw = await withTimeout(redis.get<string>(redisKey(tenantId, this.name, roleId)));
        if (typeof raw === "string") {
          const hit = JSON.parse(raw) as { value: T; at: number };
          if (now - hit.at <= this.ttlMs) return hit;
        }
      }
    } catch (error) {
      console.error("[ADVISOR] lecture du cache impossible", error);
    }
    return this.memory.get(`${tenantId}:${roleId}`, now);
  }

  async set(tenantId: string, roleId: string, value: T, now = Date.now()): Promise<void> {
    this.memory.set(`${tenantId}:${roleId}`, value, now);
    try {
      const redis = getRedis();
      if (redis) await withTimeout(redis.set(redisKey(tenantId, this.name, roleId), JSON.stringify({ value, at: now }), { ex: Math.ceil(this.ttlMs / 1000) }));
    } catch (error) {
      console.error("[ADVISOR] écriture du cache impossible", error);
    }
  }
}

/** Jour calendaire à Kinshasa. */
export function kinshasaDay(now = Date.now()): string {
  return new Date(now + BUSINESS_UTC_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10);
}

export function dailyLimit(): number {
  const n = Number(process.env.AI_DAILY_LIMIT);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DEFAULT_DAILY_CALL_LIMIT;
}

const usage = new Map<string, { day: string; count: number }>();

/** Réserve un appel (incrément atomique dans Redis) : false si le plafond du jour est atteint. */
export async function takeDailyCall(tenantId: string, limit = dailyLimit(), now = Date.now()): Promise<boolean> {
  const day = kinshasaDay(now);
  try {
    const redis = getRedis();
    if (redis) {
      const key = redisKey(tenantId, "calls", day);
      const [count] = await withTimeout(redis.multi().incr(key).expire(key, COUNTER_TTL_SECONDS).exec<[number, number]>());
      // La mémoire suit le compteur partagé, pour un repli qui ne repart pas de zéro.
      usage.set(tenantId, { day, count: Math.min(Number(count), limit) });
      return Number(count) <= limit;
    }
  } catch (error) {
    console.error("[ADVISOR] compteur quotidien Redis impossible", error);
  }
  const u = usage.get(tenantId);
  if (!u || u.day !== day) { usage.set(tenantId, { day, count: 1 }); return true; }
  if (u.count >= limit) return false;
  u.count += 1;
  return true;
}
