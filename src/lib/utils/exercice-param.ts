import { Types } from "mongoose";

import Annee from "@/lib/models/Annee";
import { Tenant } from "@/lib/models/User";
import connectToDb from "@/lib/utils/db";

/**
 * Exercice à afficher sur les pages sans slug dans l'adresse (Fonds,
 * Immobilisations, Journal, Clôture) : celui du paramètre `?exercice=slug`
 * s'il appartient au tenant, sinon l'exercice actif, sinon le plus récent
 * exercice actif. Le tenant vient toujours de la session, jamais de l'adresse.
 */
export async function resolveExercice(
  tenantId: string,
  slug?: string | string[] | null,
) {
  await connectToDb();
  const tenantOid = new Types.ObjectId(tenantId);
  const fields = "_id slug debut fin status";

  if (typeof slug === "string" && slug) {
    const chosen = await Annee.findOne({ tenantId: tenantOid, slug })
      .select(fields)
      .lean();
    if (chosen) return chosen;
  }

  const tenant = await Tenant.findById(tenantOid).select("activeAnneeId").lean();
  if (tenant?.activeAnneeId) {
    const active = await Annee.findOne({
      _id: tenant.activeAnneeId,
      tenantId: tenantOid,
    })
      .select(fields)
      .lean();
    if (active) return active;
  }

  return Annee.findOne({ tenantId: tenantOid, status: "ACTIVE" })
    .select(fields)
    .sort({ debut: -1 })
    .lean();
}
