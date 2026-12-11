import { after } from "next/server";
import EventRequest from "@/lib/models/EventRequest";
import { Tenant } from "@/lib/models/User";
import { sendMetaEvent } from "@/lib/meta/capi";

/*
 * Après le paiement d'un pack : événement Purchase vers Meta (Conversions API)
 * et passage en « Cliente » des demandes d'invitation du même numéro.
 * Exécuté après la réponse : n'affecte jamais le paiement.
 */
export function schedulePackPurchase(input: { anneeId: string; tenantId: string; amount?: number | null; currency?: string | null; plan?: string | null }) {
  after(async () => {
    try {
      const tenant = await Tenant.findById(input.tenantId).select("email telephone").lean();
      const digits = (tenant?.telephone ?? "").replace(/\D/g, "");
      const phone = digits.length >= 9 ? `243${digits.slice(-9)}` : null;

      if (phone) {
        await EventRequest.updateMany(
          { phone, status: { $in: ["INVITED", "CONFIRMED", "ATTENDED"] } },
          { $set: { status: "CUSTOMER" } },
        );
      }

      await sendMetaEvent({
        eventName: "Purchase",
        eventId: `annee-${input.anneeId}`,
        actionSource: "system_generated",
        user: { phone, email: tenant?.email, externalId: input.tenantId },
        customData: { value: input.amount ?? 0, currency: input.currency ?? "USD", content_name: input.plan ?? undefined },
      });
    } catch (error) {
      console.warn("[EVENTS] suivi d'achat impossible", error instanceof Error ? error.message : error);
    }
  });
}
