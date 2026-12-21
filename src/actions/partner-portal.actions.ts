"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { requirePartnerSession } from "@/lib/auth/partner-session";
import FinancingShare from "@/lib/models/FinancingShare";
import { addMonths } from "@/lib/partners/sharing";
import type { ActionResult } from "@/lib/utils/action-result";
import connectToDb from "@/lib/utils/db";
import { publishTenantPartnerEvent } from "@/lib/utils/realtime";

/* ───── Côté partenaire : boîte de demandes, réponse, liste des dossiers partagés ───── */

/** Accepter (la durée de partage court à partir de maintenant) ou refuser une demande en attente. */
export async function respondToShare(shareId: string, decision: "ACCEPTE" | "REFUSE", note = ""): Promise<ActionResult<null>> {
  let partner;
  try {
    partner = await requirePartnerSession();
  } catch {
    return { success: false, message: "Session expirée. Reconnectez-vous." };
  }
  if (!Types.ObjectId.isValid(shareId) || (decision !== "ACCEPTE" && decision !== "REFUSE")) return { success: false, message: "Demande introuvable." };
  await connectToDb();
  const current = await FinancingShare.findOne({ _id: shareId, partnerId: partner.partnerId, status: "EN_ATTENTE" }).select("durationMonths tenantId").lean();
  if (!current) return { success: false, message: "Cette demande n'est plus en attente." };
  const now = new Date();
  const updated = await FinancingShare.findOneAndUpdate(
    { _id: shareId, partnerId: partner.partnerId, status: "EN_ATTENTE" },
    {
      $set: {
        status: decision,
        respondedAt: now,
        responseNote: note.trim().slice(0, 600),
        expiresAt: decision === "ACCEPTE" ? addMonths(now, current.durationMonths) : null,
      },
    },
  ).select("_id").lean();
  if (!updated) return { success: false, message: "Cette demande n'est plus en attente." };
  await publishTenantPartnerEvent(current.tenantId.toString(), "share-responded", {
    shareId,
    decision,
    partnerName: partner.institutionName,
  });
  revalidatePath("/partenaire", "layout");
  return { success: true, message: decision === "ACCEPTE" ? "Demande acceptée. Le dossier est consultable en lecture seule." : "Demande refusée.", data: null };
}

