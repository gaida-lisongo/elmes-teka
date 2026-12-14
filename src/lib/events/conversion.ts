import type { RequestStatus } from "@/lib/events/enums";
import { after } from "next/server";
import EventRequest from "@/lib/models/EventRequest";
import { Tenant, User, type ITenantMarketing } from "@/lib/models/User";
import { metaPhone, sendMetaEvent } from "@/lib/meta/capi";
import { appOrigin } from "@/lib/utils/app-url";

/*
 * Conversions Meta du parcours entrepreneur (Conversions API, côté serveur).
 * Tout s'exécute après la réponse (after) : un échec Meta n'affecte jamais l'inscription ni le paiement.
 * Les données personnelles sont hachées (SHA-256) dans sendMetaEvent avant l'envoi.
 */

type TenantIdentity = {
  email?: string | null;
  telephone?: string | null;
  firstName?: string | null;
  marketing?: ITenantMarketing;
};

async function loadIdentity(tenantId: string): Promise<TenantIdentity> {
  const tenant = await Tenant.findById(tenantId).select("email telephone userId +marketing").lean();
  if (!tenant) return {};
  const user = await User.findById(tenant.userId).select("pseudo").lean();
  return {
    email: tenant.email,
    telephone: tenant.telephone,
    firstName: user?.pseudo?.split(" ")[0] ?? null,
    marketing: tenant.marketing,
  };
}

function metaUser(tenantId: string, identity: TenantIdentity) {
  const m = identity.marketing ?? {};
  return {
    phone: identity.telephone,
    email: identity.email,
    firstName: identity.firstName,
    externalId: tenantId,
    ip: m.ip,
    userAgent: m.userAgent,
    fbp: m.fbp,
    fbc: m.fbc,
  };
}

async function sourceUrl(path: string): Promise<string | undefined> {
  try {
    return `${await appOrigin()}${path}`;
  } catch {
    return undefined;
  }
}

/** Compte entrepreneur créé : CompleteRegistration (dédoublonné avec le pixel par eventId). */
export function scheduleRegistration(input: { tenantId: string; eventId: string; plan?: string | null }) {
  after(async () => {
    try {
      const identity = await loadIdentity(input.tenantId);
      await sendMetaEvent({
        eventName: "CompleteRegistration",
        eventId: input.eventId,
        eventSourceUrl: await sourceUrl("/signup"),
        user: metaUser(input.tenantId, identity),
        customData: { content_name: input.plan ?? "STARTER", status: "registered" },
      });
    } catch (error) {
      console.warn("[META] suivi d'inscription impossible", error instanceof Error ? error.message : error);
    }
  });
}

/** Paiement d'un pack lancé (demande FlexPay envoyée) : InitiateCheckout. */
export function scheduleCheckout(input: {
  tenantId: string;
  anneeId: string;
  orderNumber: string;
  amount?: number | null;
  currency?: string | null;
  plan?: string | null;
}) {
  after(async () => {
    try {
      const identity = await loadIdentity(input.tenantId);
      await sendMetaEvent({
        eventName: "InitiateCheckout",
        eventId: `checkout-${input.orderNumber}`,
        eventSourceUrl: await sourceUrl("/annees"),
        user: metaUser(input.tenantId, identity),
        customData: {
          value: input.amount ?? 0,
          currency: input.currency ?? "USD",
          content_name: input.plan ?? "STARTER",
          content_type: "product",
          num_items: 1,
        },
      });
    } catch (error) {
      console.warn("[META] suivi de paiement impossible", error instanceof Error ? error.message : error);
    }
  });
}

/*
 * Après le paiement d'un pack : Purchase vers Meta (Conversions API)
 * et passage en « Cliente » des demandes d'invitation du même numéro.
 * Exécuté après la réponse : n'affecte jamais le paiement.
 * Le paiement est confirmé par FlexPay (webhook) : on rattache l'achat au navigateur
 * enregistré à l'inscription ou au lancement du paiement (fbp, fbc, IP, navigateur).
 */
export function schedulePackPurchase(input: { anneeId: string; tenantId: string; amount?: number | null; currency?: string | null; plan?: string | null }) {
  after(async () => {
    try {
      const identity = await loadIdentity(input.tenantId);
      const phone = metaPhone(identity.telephone);

      if (phone.length === 12) {
        const filter = { phone, status: { $in: ["INVITED", "CONFIRMED", "ATTENDED"] as RequestStatus[] } };
        const converted = await EventRequest.find(filter).select("_id").lean();
        await EventRequest.updateMany(filter, { $set: { status: "CUSTOMER" } });
        await Promise.all(converted.map((r) => sendInviteStage({ requestId: String(r._id), stage: "CUSTOMER" })));
      }

      const user = metaUser(input.tenantId, identity);
      await sendMetaEvent({
        eventName: "Purchase",
        eventId: `annee-${input.anneeId}`,
        // « website » exige le navigateur de l'acheteur : sinon l'achat est déclaré par le système.
        actionSource: user.userAgent ? "website" : "system_generated",
        eventSourceUrl: user.userAgent ? await sourceUrl("/annees") : undefined,
        user,
        customData: {
          value: input.amount ?? 0,
          currency: input.currency ?? "USD",
          content_name: input.plan ?? undefined,
          content_type: "product",
          num_items: 1,
        },
      });
    } catch (error) {
      console.warn("[EVENTS] suivi d'achat impossible", error instanceof Error ? error.message : error);
    }
  });
}

/*
 * Tunnel des invités TEKA-Talk : chaque étape franchie remonte à Meta, pour mesurer (et plus tard optimiser)
 * les campagnes sur la qualité des invités et pas seulement sur le nombre de demandes.
 * Un eventId fixe par demande et par étape : Meta ignore les doublons si l'étape est réenregistrée.
 */
const INVITE_STAGE_EVENTS = {
  QUALIFIED: "InviteQualified",
  // Pas un statut : l'invité a choisi lui-même sa place (formulaire, étape 3, ou lien du catalogue). Prospect engagé (pas encore qualifié : la qualification reste décidée par l'équipe).
  PLACE: "PlaceChosen",
  CONFIRMED: "Schedule",
  ATTENDED: "EventAttended",
  CUSTOMER: "BecameCustomer",
} as const;

export type InviteStage = keyof typeof INVITE_STAGE_EVENTS;

export function isTrackedInviteStage(status: string): status is InviteStage {
  return status !== "PLACE" && status in INVITE_STAGE_EVENTS;
}

/** event_id partagé par le pixel et la Conversions API pour le dédoublonnage. */
export const inviteStageEventId = (requestId: string, stage: InviteStage) => `invite-${requestId}-${stage.toLowerCase()}`;

type InviteStageInput = { requestId: string; stage: InviteStage; byInvitee?: boolean };

/** À appeler uniquement après l'écriture du nouveau statut en base (envoi après la réponse). */
export function scheduleInviteStage(input: InviteStageInput) {
  after(() => sendInviteStage(input));
}

async function sendInviteStage(input: InviteStageInput) {
    try {
      const request = await EventRequest.findById(input.requestId)
        .select("fullName phone commune tracking eventId")
        .populate<{ eventId: { title?: string; slug?: string } | null }>("eventId", "title slug")
        .lean();
      if (!request) return;
      const t = request.tracking ?? {};
      const event = request.eventId;
      await sendMetaEvent({
        eventName: INVITE_STAGE_EVENTS[input.stage],
        eventId: inviteStageEventId(input.requestId, input.stage),
        // L'invité qui confirme agit depuis son navigateur ; les autres étapes sont saisies par l'équipe.
        actionSource: input.byInvitee ? "website" : "system_generated",
        eventSourceUrl: event?.slug ? await sourceUrl(`/evenements/${event.slug}`) : undefined,
        user: {
          phone: request.phone,
          firstName: request.fullName?.split(/\s+/)[0],
          city: request.commune,
          ip: t.ip,
          userAgent: t.userAgent,
          fbp: t.fbp,
          fbc: t.fbc,
        },
        customData: {
          content_name: event?.title,
          content_category: "TEKA-Talk",
          status: input.stage,
          utm_campaign: t.utmCampaign,
          utm_content: t.utmContent,
        },
      });
    } catch (error) {
      console.warn("[META] étape invité non envoyée", input.stage, error instanceof Error ? error.message : error);
    }
}
