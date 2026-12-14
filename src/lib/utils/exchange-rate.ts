import { Types } from "mongoose";

import Annee from "@/lib/models/Annee";
import { Tenant } from "@/lib/models/User";
import connectToDb from "@/lib/utils/db";
import { isValidRate } from "@/lib/utils/money";

function envRate(): number {
  const value = Number(process.env.EXCHANGE);
  return isValidRate(value) ? value : 0;
}

/**
 * Taux de change (CDF pour 1 USD) à utiliser pour un tenant.
 *
 * Ordre de résolution :
 * 1. l'exercice `anneeId` (s'il appartient bien au tenant et porte un taux) ;
 * 2. à défaut d'`anneeId`, l'exercice actif du tenant, puis le plus récent
 *    exercice actif qui porte un taux ;
 * 3. la variable d'environnement `EXCHANGE`.
 *
 * Retourne 0 si aucun taux n'est disponible (comportement historique de
 * `Number(process.env.EXCHANGE) || 0`). Ne jamais lire `process.env.EXCHANGE`
 * ailleurs.
 */
export async function getExchangeRate(
  tenantId: string | null | undefined,
  anneeId?: string | null,
): Promise<number> {
  try {
    if (!tenantId || !Types.ObjectId.isValid(tenantId)) return envRate();
    await connectToDb();
    const tenantOid = new Types.ObjectId(tenantId);

    if (anneeId && Types.ObjectId.isValid(anneeId)) {
      const annee = await Annee.findOne({ _id: anneeId, tenantId: tenantOid })
        .select("exchangeRate")
        .lean();
      if (isValidRate(annee?.exchangeRate)) return annee.exchangeRate;
      return envRate();
    }

    const tenant = await Tenant.findById(tenantOid)
      .select("activeAnneeId")
      .lean();
    if (tenant?.activeAnneeId) {
      const active = await Annee.findOne({
        _id: tenant.activeAnneeId,
        tenantId: tenantOid,
      })
        .select("exchangeRate")
        .lean();
      if (isValidRate(active?.exchangeRate)) return active.exchangeRate;
    }

    const latest = await Annee.findOne({
      tenantId: tenantOid,
      status: "ACTIVE",
      exchangeRate: { $gt: 0 },
    })
      .select("exchangeRate")
      .sort({ debut: -1 })
      .lean();
    if (isValidRate(latest?.exchangeRate)) return latest.exchangeRate;
  } catch {
    // Repli silencieux : l'affichage ne doit jamais dépendre du taux pour fonctionner.
  }
  return envRate();
}
