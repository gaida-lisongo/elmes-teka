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
        await EventRequest.updateMany(
          { phone, status: { $in: ["INVITED", "CONFIRMED", "ATTENDED"] } },
          { $set: { status: "CUSTOMER" } },
        );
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
