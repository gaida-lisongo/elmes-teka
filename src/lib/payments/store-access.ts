import { Types } from "mongoose";
import Store, { type IStore } from "@/lib/models/Store";
import Annee from "@/lib/models/Annee";
import { Tenant } from "@/lib/models/User";
import connectToDb from "@/lib/utils/db";
import { PLAN_STORE_LIMITS, isPlan, type Plan } from "@/lib/payments/plans";

/** Le verrou d'écriture tenant sérialise les créations concurrentes dans la transaction. */
export async function createStoreWithinPlan(tenantId: string, input: Pick<IStore, "designation" | "description" | "reference"> & Partial<Pick<IStore, "coordonnes" | "photos">>) {
  const db = await connectToDb();
  const session = await db.startSession();
  try {
    return await session.withTransaction(async () => {
      const owner = await Tenant.updateOne({ _id: tenantId, status: "ACTIVE" }, { $inc: { storeCreationVersion: 1 } }, { session });
      if (!owner.matchedCount) throw new Error("Entreprise inactive.");
      // Boutiques non archivées : une boutique archivée libère sa place.
      const existing = await Store.countDocuments({ tenantId, status: { $ne: "ARCHIVED" } }).session(session);
      if (existing > 0) {
        const now = new Date();
        const subscriptions = await Annee.find({ tenantId, status: "ACTIVE", "provider.status": "PAID", debut: { $lte: now }, fin: { $gt: now } })
          .select("plan")
          .session(session)
          .lean();
        const plans = subscriptions.map((annee) => (isPlan(annee.plan) ? annee.plan : "STARTER") as Plan);
        const plan: Plan = plans.includes("PREMIUM") ? "PREMIUM" : plans.includes("BUSINESS") ? "BUSINESS" : "STARTER";
        const limit = PLAN_STORE_LIMITS[plan];
        if (limit !== null && existing >= limit) {
          throw new Error(
            plan === "STARTER"
              ? "Créer plusieurs boutiques nécessite Business (jusqu'à 5) ou Premium (illimité)."
              : `Business permet jusqu'à ${limit} boutiques. Passez à Premium pour en ajouter d'autres.`,
          );
        }
      }
      const [store] = await Store.create([{ ...input, tenantId: new Types.ObjectId(tenantId), status: "ACTIVE", capitals: [], caisses: [] }], { session });
      await Tenant.updateOne({ _id: tenantId }, { $addToSet: { storesId: store._id } }, { session });
      return store;
    });
  } finally { await session.endSession(); }
}
