import { Types } from "mongoose";

import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";

/*
 * Débit des crédits du Conseiller. Module serveur ordinaire, PAS « use server » : un client ne peut pas
 * l'appeler. tenantId et anneeId viennent de checkAdvisorAccess() (session), amount du barème serveur.
 * Une seule écriture conditionnelle : deux requêtes simultanées ne peuvent pas dépasser `total`.
 * Retourne false si le solde ne suffit plus (rien n'est débité).
 */
export async function debitCredits(tenantId: string, anneeId: string, amount: number): Promise<boolean> {
  if (!Types.ObjectId.isValid(anneeId) || !Number.isInteger(amount) || amount <= 0) return false;
  await connectToDb();
  const res = await Annee.updateOne(
    {
      _id: anneeId,
      tenantId,
      plan: "PREMIUM",
      status: "ACTIVE",
      $expr: { $lte: [{ $add: [{ $ifNull: ["$aiCredits.used", 0] }, amount] }, { $ifNull: ["$aiCredits.total", 0] }] },
    },
    { $inc: { "aiCredits.used": amount } },
  );
  return res.modifiedCount === 1;
}
