import { randomUUID } from "node:crypto";

import { TtlCache, withTimeout } from "@/lib/advisor/cache";
import { NAMESPACE, getRedis, persistentTenantKey } from "@/lib/cache/redis";

/*
 * Idempotence du Conseiller : une même demande n'est exécutée, payée et débitée qu'une fois.
 * - même instance : la seconde demande attend la première et reçoit son résultat ;
 * - entre instances : verrou Redis (SET NX avec expiration), la seconde reçoit « déjà en cours » ;
 * - résultat réussi mémorisé (si resultTtlMs) et rendu tel quel quand la même clé revient.
 * Redis absent, lent ou en erreur : repli sur la mémoire de l'instance, jamais d'exception.
 * La clé est toujours liée au tenantId de la session. Un échec n'est pas mémorisé : un nouvel essai s'exécute.
 */

/** Au moins le pire cas d'une demande (2 essais de 45 s par appel au modèle) plus une marge. */
export const REQUEST_LOCK_MS = 150_000;
/** Recommandations : jusqu'à deux appels (JSON invalide), donc deux fois plus long. */
export const RECOMMENDATIONS_LOCK_MS = 240_000;
export const RESULT_TTL_MS = 60 * 60_000;

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** UUID v4 envoyé par le client, en minuscules ; null si le format n'est pas exact. */
export function parseRequestId(value: unknown): string | null {
  return typeof value === "string" && UUID_V4.test(value) ? value.toLowerCase() : null;
}

const running = new Map<string, Promise<unknown>>();
const results = new TtlCache<unknown>(RESULT_TTL_MS);

export interface Once<T> {
  tenantId: string;
  /** Parties de la clé, après le tenant. */
  key: string[];
  lockMs: number;
  /** Absent : le résultat n'est pas mémorisé, seul le verrou s'applique. */
  resultTtlMs?: number;
  execute: () => Promise<T>;
  succeeded: (result: T) => boolean;
  /** Réponse quand la même demande s'exécute sur une autre instance. */
  busy: () => T;
}

/** shared : le résultat vient d'une autre exécution (aucun appel ni débit pour cette demande). */
export async function runOnce<T>(once: Once<T>): Promise<{ result: T; shared: boolean }> {
  const id = [once.tenantId, ...once.key].join(":");
  const current = running.get(id) as Promise<{ result: T; shared: boolean }> | undefined;
  if (current) return { result: (await current).result, shared: true };
  // Posé avant tout await : c'est le verrou mémoire de l'instance.
  const promise = guarded(id, once);
  running.set(id, promise);
  try {
    return await promise;
  } finally {
    running.delete(id);
  }
}

async function guarded<T>(id: string, once: Once<T>): Promise<{ result: T; shared: boolean }> {
  if (once.resultTtlMs) {
    const hit = results.get(id);
    if (hit) return { result: hit.value as T, shared: true };
  }

  const redisKey = (suffix: string) => NAMESPACE + persistentTenantKey(once.tenantId, "advisor", "idem", ...once.key, suffix);
  const token = randomUUID();
  let redis: ReturnType<typeof getRedis> = null;
  let locked = false;

  const stored = async (): Promise<{ result: T; shared: boolean } | null> => {
    if (!redis || !once.resultTtlMs) return null;
    const raw = await withTimeout(redis.get<string>(redisKey("result")));
    return typeof raw === "string" ? { result: JSON.parse(raw) as T, shared: true } : null;
  };
  const release = async () => {
    if (!redis || !locked) return;
    try {
      // Ne supprime que son propre verrou.
      if ((await withTimeout(redis.get<string>(redisKey("lock")))) === token) await withTimeout(redis.del(redisKey("lock")));
    } catch (error) {
      console.error("[ADVISOR] libération du verrou impossible", error);
    }
  };

  try {
    redis = getRedis();
    if (redis) {
      const before = await stored();
      if (before) return before;
      locked = true; // Même si la réponse se perd, on tentera de libérer le verrou.
      const acquired = await withTimeout(redis.set(redisKey("lock"), token, { nx: true, ex: Math.ceil(once.lockMs / 1000) }));
      // Un nouvel envoi réseau du client Redis peut trouver notre propre verrou.
      if (!acquired && (await withTimeout(redis.get<string>(redisKey("lock")))) !== token) {
        return (await stored()) ?? { result: once.busy(), shared: true };
      }
      // La demande identique a pu se terminer entre la première lecture et la prise du verrou.
      const after = await stored();
      if (after) {
        await release();
        return after;
      }
    }
  } catch (error) {
    console.error("[ADVISOR] verrou Redis impossible, repli sur la mémoire", error);
    await release();
    redis = null;
  }

  try {
    const result = await once.execute();
    if (once.resultTtlMs && once.succeeded(result)) {
      results.set(id, result);
      try {
        if (redis) await withTimeout(redis.set(redisKey("result"), JSON.stringify(result), { ex: Math.ceil(once.resultTtlMs / 1000) }));
      } catch (error) {
        console.error("[ADVISOR] résultat non mémorisé dans Redis", error);
      }
    }
    return { result, shared: false };
  } finally {
    await release();
  }
}
