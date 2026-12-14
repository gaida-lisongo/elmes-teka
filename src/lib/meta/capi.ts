import { createHash } from "node:crypto";

/*
 * Meta Conversions API (côté serveur).
 * Variables : NEXT_PUBLIC_META_PIXEL_ID (public), META_CAPI_ACCESS_TOKEN (secret, jamais exposé),
 * META_TEST_EVENT_CODE (optionnel, pour l'outil « Tester les événements » de Meta).
 * Sans configuration, les envois sont ignorés silencieusement : le site fonctionne sans Meta.
 */

const GRAPH_VERSION = "v27.0";

type MetaUserData = {
  phone?: string | null;
  email?: string | null;
  firstName?: string | null;
  city?: string | null;
  externalId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
};

export type MetaEventInput = {
  /** Événements standards Meta, ou événements personnalisés du tunnel d'invitation (InviteQualified, EventAttended, BecameCustomer). */
  eventName:
    | "Lead"
    | "Purchase"
    | "CompleteRegistration"
    | "Schedule"
    | "InitiateCheckout"
    | "ViewContent"
    | "InviteQualified"
    | "PlaceChosen"
    | "EventAttended"
    | "BecameCustomer";
  eventId: string;
  eventSourceUrl?: string;
  actionSource?: "website" | "system_generated";
  user: MetaUserData;
  customData?: Record<string, string | number | null | undefined>;
};

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const clean = (value?: string | null) => (value ?? "").trim().toLowerCase();

/** Numéro au format international sans + (243XXXXXXXXX) : seul format que Meta sait rapprocher. */
export function metaPhone(value?: string | null): string {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.startsWith("243") && digits.length === 12) return digits;
  if (digits.length === 10 && digits.startsWith("0")) return `243${digits.slice(1)}`;
  if (digits.length === 9) return `243${digits}`;
  return digits;
}

export function metaConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_META_PIXEL_ID && process.env.META_CAPI_ACCESS_TOKEN);
}

function userData(user: MetaUserData) {
  const data: Record<string, string | string[]> = {};
  const phone = metaPhone(user.phone);
  if (phone) data.ph = [sha256(phone)];
  if (clean(user.email)) data.em = [sha256(clean(user.email))];
  if (clean(user.firstName)) data.fn = [sha256(clean(user.firstName))];
  if (clean(user.city)) data.ct = [sha256(clean(user.city).replace(/[^a-z]/g, ""))];
  if (clean(user.externalId)) data.external_id = [sha256(clean(user.externalId))];
  data.country = [sha256("cd")];
  if (user.ip) data.client_ip_address = user.ip;
  if (user.userAgent) data.client_user_agent = user.userAgent;
  if (user.fbp) data.fbp = user.fbp;
  if (user.fbc) data.fbc = user.fbc;
  return data;
}

/** Envoie un événement à Meta. Ne lève jamais d'erreur : un échec Meta ne doit pas casser l'action métier. */
export async function sendMetaEvent(input: MetaEventInput): Promise<boolean> {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const token = process.env.META_CAPI_ACCESS_TOKEN;
  if (!pixelId || !token) return false;

  const body = {
    data: [
      {
        event_name: input.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: input.eventId,
        action_source: input.actionSource ?? "website",
        ...(input.eventSourceUrl ? { event_source_url: input.eventSourceUrl } : {}),
        user_data: userData(input.user),
        ...(input.customData ? { custom_data: input.customData } : {}),
      },
    ],
    ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}),
    // Token dans le corps plutôt que dans l'URL : il n'apparaît pas dans les journaux d'URL.
    access_token: token,
  };

  try {
    const response = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      console.warn("[META CAPI] refus", input.eventName, response.status, (await response.text()).slice(0, 300));
      return false;
    }
    return true;
  } catch (error) {
    console.warn("[META CAPI] envoi impossible", input.eventName, error instanceof Error ? error.message : error);
    return false;
  }
}
