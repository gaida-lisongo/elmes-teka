import { Redis } from "@upstash/redis";
import { unstable_rethrow } from "next/navigation";

/*
 * Cache JSON partagé (Upstash Redis, REST/HTTPS) pour les lectures coûteuses.
 *
 * Règles :
 * - ne mettre en cache que des valeurs déjà sérialisées (pas de document Mongoose, ObjectId ou Date) ;
 * - jamais de session, mot de passe, hash, apiSecret ou autre secret ;
 * - toute donnée d'un tenant passe par tenantCacheKey() : la clé commence toujours par tenant:{tenantId}: ;
 * - sans UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN, ou si Redis répond mal, on lit directement la base.
 */

let client: Redis | null | undefined;

/** Client partagé, ou null si Upstash n'est pas configuré. */
export function getRedis(): Redis | null {
  if (client !== undefined) return client;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  client =
    url && token
      ? new Redis({
          url,
          token,
          automaticDeserialization: false,
          retry: { retries: 1, backoff: () => 50 },
          // Le client force sinon `cache: "no-store"`, ce qui rendrait dynamiques les pages statiques (ISR).
          // "default" : aucun cache de données Next à l'exécution, la page reste statique.
          cache: "default",
        })
      : null;
  return client;
}

// Production, préversions et postes locaux ont chacun leur base : ils ne partagent pas leurs clés.
export const NAMESPACE = `teka:${process.env.VERCEL_ENV ?? "local"}:`;

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const SAFE_PART = /^[a-zA-Z0-9_.-]{1,120}$/;

function assertSafeParts(parts: string[]) {
  for (const part of parts) {
    if (!SAFE_PART.test(part)) throw new Error(`Clé de cache invalide : ${part}`);
  }
}

/** Clé publique (site internet), ex. publicCacheKey("events", "list"). */
export function publicCacheKey(...parts: string[]): string {
  assertSafeParts(parts);
  return ["public", ...parts].join(":");
}

/** Clé d'une donnée de tenant, toujours préfixée par tenant:{tenantId}:. */
export function tenantCacheKey(tenantId: string, ...parts: string[]): string {
  if (!OBJECT_ID.test(tenantId)) throw new Error("Identifiant de tenant invalide pour le cache.");
  assertSafeParts(parts);
  return ["tenant", tenantId.toLowerCase(), ...parts].join(":");
}

/**
 * Clé de tenant qui survit à invalidateCachePrefix(tenantCacheKey(tenantId) + ":") (appelé à chaque changement
 * de données par le temps réel) : pour un plafond d'appels ou un résultat payé. Commence par persist:tenant:{tenantId}:.
 */
export function persistentTenantKey(tenantId: string, ...parts: string[]): string {
  return `persist:${tenantCacheKey(tenantId, ...parts)}`;
}

/**
 * JSON de la valeur, ou null si elle ne ressort pas identique d'un aller-retour JSON
 * (Date, ObjectId, document Mongoose, NaN/Infinity) : une telle valeur n'est pas mise en cache.
 */
function toCacheJson(value: unknown): string | null {
  let safe = true;
  const json = JSON.stringify(value, function (this: Record<string, unknown>, key: string, serialized: unknown) {
    const raw = this[key];
    if (
      raw instanceof Date ||
      (typeof raw === "number" && !Number.isFinite(raw)) ||
      (raw !== null && typeof raw === "object" && ("_bsontype" in raw || "$__" in raw))
    ) {
      safe = false;
    }
    return serialized;
  });
  return safe && json !== undefined ? json : null;
}

/**
 * Renvoie la valeur en cache, sinon exécute loader(), la met en cache pour ttlSeconds et la renvoie.
 * Une panne de Redis ne bloque jamais la lecture : on retombe sur loader().
 * shouldCache permet d'écarter un résultat partiel (ex. une analyse en échec).
 */
export async function cached<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
  shouldCache: (value: T) => boolean = () => true,
): Promise<T> {
  const redis = getRedis();
  if (!redis) return loader();

  try {
    const hit = await redis.get<string>(NAMESPACE + key);
    if (typeof hit === "string") return JSON.parse(hit) as T;
  } catch (error) {
    unstable_rethrow(error);
    console.error("[CACHE] lecture impossible", key, error);
  }

  const value = await loader();
  if (!shouldCache(value)) return value;
  const json = toCacheJson(value);
  if (json === null) {
    console.warn("[CACHE] valeur non sérialisée, non mise en cache", key);
    return value;
  }
  try {
    await redis.set(NAMESPACE + key, json, { ex: ttlSeconds });
  } catch (error) {
    unstable_rethrow(error);
    console.error("[CACHE] écriture impossible", key, error);
  }
  return value;
}

/** Supprime les clés données. */
export async function invalidateCache(...keys: string[]): Promise<void> {
  const redis = getRedis();
  if (!redis || !keys.length) return;
  try {
    await redis.del(...keys.map((key) => NAMESPACE + key));
  } catch (error) {
    console.error("[CACHE] invalidation impossible", keys, error);
  }
}

/** Supprime toutes les clés qui commencent par prefix (ex. tenantCacheKey(id) + ":"). */
export async function invalidateCachePrefix(prefix: string): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    let cursor: string | number = 0;
    do {
      const [next, keys]: [string | number, string[]] = await redis.scan(cursor, { match: `${NAMESPACE}${prefix}*`, count: 200 });
      if (keys.length) await redis.del(...keys);
      cursor = next;
    } while (String(cursor) !== "0");
  } catch (error) {
    console.error("[CACHE] invalidation par préfixe impossible", prefix, error);
  }
}

let buildDbUnavailable = false;

/**
 * Pendant `next build`, une base injoignable ne doit pas faire échouer le build des pages publiques :
 * on rend alors la valeur de repli et la page se régénère (ISR) dès que la base répond.
 * À l'exécution, l'erreur remonte normalement (Next conserve la dernière version valide de la page).
 */
export async function withBuildFallback<T>(loader: () => Promise<T>, fallback: T): Promise<T> {
  if (process.env.NEXT_PHASE !== "phase-production-build") return loader();
  if (buildDbUnavailable) return fallback;
  try {
    return await loader();
  } catch (error) {
    unstable_rethrow(error);
    buildDbUnavailable = true;
    console.warn("[CACHE] base injoignable pendant le build : valeur de repli utilisée", error instanceof Error ? error.message : error);
    return fallback;
  }
}
