import { Types } from "mongoose";
import Annee from "@/lib/models/Annee";
import Store from "@/lib/models/Store";

/**
 * Vérifie que l'exercice est actif et payé pour le tenant propriétaire de la boutique.
 * La facturation se fait par exercice comptable : c'est l'exercice qui ouvre le droit
 * d'enregistrer des opérations (liquidités, créances, dettes).
 *
 * Compatibilité : si la boutique garde un ancien abonnement actif pour cet exercice,
 * son plafond de transactions reste appliqué et son compteur incrémenté.
 *
 * @throws Error si l'exercice n'est pas actif et payé, ou si un plafond hérité est atteint
 */
export async function checkAndIncrementQuota(
  shopId: string,
  anneeId: string
): Promise<void> {
  const storeOid = new Types.ObjectId(shopId);
  const anneeOid = new Types.ObjectId(anneeId);

  const store = await Store.findById(storeOid).select("tenantId subscriptions").lean();
  if (!store) throw new Error("Boutique introuvable.");

  const annee = await Annee.findOne({
    _id: anneeOid,
    tenantId: store.tenantId,
    status: "ACTIVE",
    "provider.status": "PAID",
  })
    .select("_id")
    .lean();
  if (!annee) throw new Error("Aucun abonnement actif pour cet exercice");

  const legacy = store.subscriptions?.find(
    (subscription) =>
      subscription.status === "ACTIVE" && subscription.anneeId.equals(anneeOid)
  );
  if (!legacy) return;

  if (legacy.transactionLimit !== null && legacy.transactionCount >= legacy.transactionLimit) {
    throw new Error("Quota de transactions atteint");
  }

  /* Incrément atomique sur le sous-document correspondant à cet anneeId */
  await Store.updateOne(
    { _id: storeOid, subscriptions: { $elemMatch: { anneeId: anneeOid, status: "ACTIVE" } } },
    { $inc: { "subscriptions.$.transactionCount": 1 } }
  );
}
