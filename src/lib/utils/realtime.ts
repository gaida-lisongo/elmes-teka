import Pusher from "pusher";
import { invalidateCachePrefix, tenantCacheKey } from "@/lib/cache/redis";

let client: Pusher | null = null;

function getPusher() {
  if (client) return client;
  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER } = process.env;
  if (!PUSHER_APP_ID || !PUSHER_KEY || !PUSHER_SECRET || !PUSHER_CLUSTER) return null;
  client = new Pusher({ appId: PUSHER_APP_ID, key: PUSHER_KEY, secret: PUSHER_SECRET, cluster: PUSHER_CLUSTER, useTLS: true });
  return client;
}

/**
 * Appelé après chaque écriture commerciale réussie : vide d'abord les agrégats du tenant mis en cache
 * (pour que le rafraîchissement déclenché par l'événement lise des chiffres à jour), puis notifie.
 */
export async function publishTenantEvent(tenantId: string, resource: "commandes" | "depenses" | "stocks" | "paiements", event: string, payload: Record<string, unknown>) {
  try {
    await invalidateCachePrefix(`${tenantCacheKey(tenantId)}:`);
  } catch (error) {
    console.error("CACHE_INVALIDATION_ERROR", { resource, event, error });
  }
  const pusher = getPusher();
  if (!pusher) return;
  try {
    await pusher.trigger(`private-tenant-${tenantId}-${resource}`, event, payload);
  } catch (error) {
    console.error("PUSHER_EVENT_ERROR", { resource, event, error });
  }
}

/** Notifie la console admin (liste des tickets) : nouveau ticket, nouvelle réponse, changement de statut. */
export async function publishAdminEvent(event: string, payload: Record<string, unknown>) {
  const pusher = getPusher();
  if (!pusher) return;
  try {
    await pusher.trigger("private-admin-tickets", event, payload);
  } catch (error) {
    console.error("PUSHER_EVENT_ERROR", { channel: "private-admin-tickets", event, error });
  }
}

/** Notifie le fil ouvert d'un ticket précis (Drawer admin) qu'un message vient d'être ajouté. */
export async function publishTicketEvent(ticketId: string, event: string, payload: Record<string, unknown>) {
  const pusher = getPusher();
  if (!pusher) return;
  try {
    await pusher.trigger(`private-ticket-${ticketId}`, event, payload);
  } catch (error) {
    console.error("PUSHER_EVENT_ERROR", { channel: `private-ticket-${ticketId}`, event, error });
  }
}
