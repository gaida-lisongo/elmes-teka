import { createHash } from "node:crypto";
import { withTimeout } from "@/lib/advisor/cache";
import { NAMESPACE, getRedis } from "@/lib/cache/redis";

/*
 * Limite des tentatives de connexion échouées (tenant, vendeur et partenaire), par identifiant saisi et par IP.
 * Chaque tentative est réservée AVANT la vérification du mot de passe (des essais en parallèle ne passent pas),
 * puis rendue si elle réussit ou si elle échoue pour une panne technique.
 * La dernière tentative autorisée relance le délai : le refus dure 15 minutes, les essais refusés ne l'allongent pas.
 * Redis Upstash partagé entre instances ; absent, lent ou en erreur : repli mémoire, jamais d'exception.
 */

export const LOGIN_WINDOW_SECONDS = 15 * 60;
export const MAX_IDENTIFIER_FAILURES = 5;
export const MAX_IP_FAILURES = 20;
export const LOGIN_BLOCKED_MESSAGE = "Trop de tentatives. Réessayez dans 15 minutes.";

const MAX_ENTRIES = 5_000;
const memory = new Map<string, { count: number; until: number }>();

interface Counter { key: string; max: number }

export interface LoginAttempt {
  /** Connexion réussie : compteur de l'identifiant à zéro, la tentative n'est pas comptée pour l'IP. */
  succeed(): Promise<void>;
  /** Panne technique : la tentative n'est pas comptée. */
  release(): Promise<void>;
}

/** « +243 81-000 » et « +24381000 » comptent ensemble, comme « Jean@X.cd » et « jean@x.cd ». */
function normalize(identifier: string): string {
  const id = identifier.normalize("NFKC").trim().toLowerCase();
  return /^\+?[\d\s().-]+$/.test(id) ? id.replace(/[^\d+]/g, "") : id;
}

// Empreinte : ni e-mail, ni téléphone, ni IP en clair dans les clés.
const counterKey = (kind: "id" | "ip", value: string) =>
  `${NAMESPACE}login:${kind}:${createHash("sha256").update(value).digest("hex").slice(0, 32)}`;

function memoryEntry(key: string, now: number) {
  const entry = memory.get(key);
  if (entry && entry.until > now) return entry;
  memory.delete(key);
  return null;
}

/** Compte une tentative et renvoie le total dans la fenêtre. */
async function reserve({ key, max }: Counter, now: number): Promise<number> {
  const entry = memoryEntry(key, now) ?? { count: 0, until: now + LOGIN_WINDOW_SECONDS * 1000 };
  entry.count += 1;
  try {
    const redis = getRedis();
    if (redis) {
      const [, count] = await withTimeout(
        redis.multi().set(key, 0, { nx: true, ex: LOGIN_WINDOW_SECONDS }).incr(key).exec<[unknown, number]>(),
      );
      entry.count = Number(count);
      if (entry.count === max) await withTimeout(redis.expire(key, LOGIN_WINDOW_SECONDS));
    }
  } catch (error) {
    console.error("[LOGIN] compteur Redis impossible", error);
  }
  if (entry.count === max) entry.until = now + LOGIN_WINDOW_SECONDS * 1000;
  if (!memory.has(key) && memory.size >= MAX_ENTRIES) memory.delete(memory.keys().next().value as string);
  memory.set(key, entry);
  return entry.count;
}

async function giveBack({ key }: Counter, now: number): Promise<void> {
  const entry = memoryEntry(key, now);
  if (entry && --entry.count <= 0) memory.delete(key);
  try {
    const redis = getRedis();
    // Une clé expirée entre-temps renaîtrait à -1 sans expiration : on la supprime.
    if (redis && (await withTimeout(redis.decr(key))) <= 0) await withTimeout(redis.del(key));
  } catch (error) {
    console.error("[LOGIN] compteur Redis impossible", error);
  }
}

async function reset({ key }: Counter): Promise<void> {
  memory.delete(key);
  try {
    const redis = getRedis();
    if (redis) await withTimeout(redis.del(key));
  } catch (error) {
    console.error("[LOGIN] remise à zéro Redis impossible", error);
  }
}

/** Première adresse de x-forwarded-for, sinon x-real-ip. */
export function clientIp(headers: { get(name: string): string | null }): string | null {
  const first = (name: string) => headers.get(name)?.split(",")[0]?.trim() || null;
  return first("x-forwarded-for") ?? first("x-real-ip");
}

/**
 * Réserve une tentative ; null = bloqué, ne pas vérifier le mot de passe.
 * identifiers : ce qui désigne le compte visé (saisie, et compte choisi dans la liste le cas échéant).
 */
export async function takeLoginAttempt(identifiers: string[], ip: string | null, now = Date.now()): Promise<LoginAttempt | null> {
  const ids: Counter[] = identifiers.map((id) => ({ key: counterKey("id", normalize(id)), max: MAX_IDENTIFIER_FAILURES }));
  const ipCounter: Counter | null = ip ? { key: counterKey("ip", ip), max: MAX_IP_FAILURES } : null;

  // L'identifiant d'abord : les essais sur un compte bloqué ne pèsent pas sur une IP partagée.
  for (const counter of ids) if ((await reserve(counter, now)) > counter.max) return null;
  if (ipCounter && (await reserve(ipCounter, now)) > ipCounter.max) {
    await Promise.all(ids.map((counter) => giveBack(counter, now)));
    return null;
  }

  return {
    async succeed() {
      await Promise.all([...ids.map(reset), ...(ipCounter ? [giveBack(ipCounter, now)] : [])]);
    },
    async release() {
      await Promise.all([...ids, ...(ipCounter ? [ipCounter] : [])].map((counter) => giveBack(counter, now)));
    },
  };
}
