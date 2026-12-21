"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { Types } from "mongoose";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import { requireFinanceScope } from "@/lib/auth/require-finance-scope";
import { requirePaidSubscription } from "@/lib/payments/subscription-access";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { isCurrency } from "@/lib/utils/money";
import connectToDb from "@/lib/utils/db";
import Creance from "@/lib/models/Creance";
import Store from "@/lib/models/Store";
import Annee from "@/lib/models/Annee";
import Customer from "@/lib/models/Customer";
import Commande from "@/lib/models/Commande";
import { checkAndIncrementQuota } from "@/lib/utils/transaction-quota";
import type { CreanceStatus } from "@/lib/models/Creance";

export type ActionResponse<T = undefined> =
  | { success: true; message: string; data: T }
  | { success: false; message: string; errors?: Record<string, string> };

export interface CreanceListItem {
  id: string;
  clientId: string;
  clientNom: string;
  commandeId: string | null;
  montant: number;
  currency: string;
  dateEcheance: string;
  dateCreation: string;
  status: CreanceStatus;
  reference: string;
  description: string;
  shopId: string;
  anneeId: string;
  createdAt: string;
}

const ref = (prefix: string) =>
  `${prefix}-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;

/* ───── Helpers ───── */

async function resolveScope(
  tenantId: string,
  shopId: string,
  anneeId: string
): Promise<ActionResponse<{ storeOid: Types.ObjectId; anneeOid: Types.ObjectId }>> {
  if (!Types.ObjectId.isValid(shopId) || !Types.ObjectId.isValid(anneeId)) {
    return { success: false, message: "Boutique ou exercice invalide." };
  }
  const tenantOid = new Types.ObjectId(tenantId);
  const storeOid = new Types.ObjectId(shopId);
  const anneeOid = new Types.ObjectId(anneeId);
  const [store, annee] = await Promise.all([
    Store.findOne({ _id: storeOid, tenantId: tenantOid }).select("_id").lean(),
    Annee.findOne({ _id: anneeOid, tenantId: tenantOid }).select("_id").lean(),
  ]);
  if (!store) return { success: false, message: "Boutique introuvable." };
  if (!annee) return { success: false, message: "Exercice introuvable." };
  return { success: true, message: "OK", data: { storeOid, anneeOid } };
}

/* ───── Liste ───── */

export async function getCreances(
  anneeId: string,
  shopId?: string
): Promise<ActionResponse<CreanceListItem[]>> {
  try {
    // Patron (toutes ses boutiques) ou vendeur (sa boutique seulement) : périmètre de la session.
    const { tenantId, storeId: forcedStore } = await requireFinanceScope();
    await requirePaidSubscription(tenantId);
    await connectToDb();

    if (!Types.ObjectId.isValid(anneeId)) {
      return { success: false, message: "Exercice invalide." };
    }

    const scope = await getCurrencyScope();
    const match: Record<string, unknown> = {
      ...scope.match,
      tenantId: new Types.ObjectId(tenantId),
      anneeId: new Types.ObjectId(anneeId),
    };
    if (forcedStore) {
      match.shopId = new Types.ObjectId(forcedStore);
    } else if (shopId && Types.ObjectId.isValid(shopId)) {
      match.shopId = new Types.ObjectId(shopId);
    }

    const items = await Creance.find(match)
      .populate("clientId", "name")
      .sort({ createdAt: -1 })
      .lean();

    return {
      success: true,
      message: "Liste récupérée.",
      data: items.map((c) => {
        // Après populate, clientId est le document client (ou null si le client a été supprimé).
        const client = c.clientId as unknown as { _id?: Types.ObjectId; name?: string } | null;
        return {
        id: c._id.toString(),
        clientId: client?._id?.toString() ?? "",
        clientNom: client?.name ?? "",
        commandeId: c.commandeId?.toString() ?? null,
        montant: c.montant,
        currency: c.currency,
        dateEcheance: c.dateEcheance.toISOString(),
        dateCreation: c.dateCreation.toISOString(),
        status: c.status,
        reference: c.reference,
        description: c.description ?? "",
        shopId: c.shopId.toString(),
        anneeId: c.anneeId.toString(),
        createdAt: c.createdAt.toISOString(),
        };
      }),
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur lors du chargement de la liste." };
  }
}

/* ───── Création ───── */

export async function createCreance(data: {
  shopId: string;
  anneeId: string;
  clientId: string;
  commandeId?: string;
  montant: number;
  currency?: string;
  dateEcheance: string;
  description?: string;
}): Promise<ActionResponse<{ id: string; reference: string }>> {
  try {
    // Le vendeur n'écrit que dans SA boutique : la boutique envoyée par le client est ignorée.
    const { tenantId, storeId: forcedStore } = await requireFinanceScope();
    await requirePaidSubscription(tenantId);
    await connectToDb();

    const shopId = forcedStore ?? data.shopId;
    const scope = await resolveScope(tenantId, shopId, data.anneeId);
    if (!scope.success) return scope;

    const errors: Record<string, string> = {};
    if (!Types.ObjectId.isValid(data.clientId)) errors.clientId = "Choisissez un client.";
    if (!Number.isFinite(data.montant) || data.montant <= 0) errors.montant = "Le montant doit être supérieur à 0.";
    if (!data.dateEcheance || isNaN(new Date(data.dateEcheance).getTime()))
      errors.dateEcheance = "La date d'échéance est invalide.";

    if (Object.keys(errors).length > 0) {
      return {
        success: false,
        message: Object.values(errors)[0] ?? "Champs invalides.",
        errors,
      };
    }

    /* Vérifier que le client appartient au tenant */
    const customer = await Customer.findOne({
      _id: new Types.ObjectId(data.clientId),
      tenantId: new Types.ObjectId(tenantId),
    })
      .select("_id")
      .lean();
    if (!customer) return { success: false, message: "Client introuvable." };

    /* La vente liée (facultative) doit appartenir au même tenant et à la même boutique */
    if (data.commandeId && Types.ObjectId.isValid(data.commandeId)) {
      const commande = await Commande.exists({ _id: new Types.ObjectId(data.commandeId), tenantId: new Types.ObjectId(tenantId), shopId: scope.data.storeOid });
      if (!commande) return { success: false, message: "Vente introuvable." };
    }

    /* Vérification et incrément du quota */
    await checkAndIncrementQuota(shopId, data.anneeId);

    const reference = ref("CRE");

    const creance = await Creance.create({
      tenantId: new Types.ObjectId(tenantId),
      shopId: scope.data.storeOid,
      anneeId: scope.data.anneeOid,
      clientId: new Types.ObjectId(data.clientId),
      commandeId: data.commandeId && Types.ObjectId.isValid(data.commandeId)
        ? new Types.ObjectId(data.commandeId)
        : undefined,
      montant: data.montant,
      currency: isCurrency(data.currency?.toUpperCase()) ? (data.currency!.toUpperCase() as "USD" | "CDF") : "CDF",
      dateEcheance: new Date(data.dateEcheance),
      dateCreation: new Date(),
      status: "EN_COURS",
      reference,
      description: data.description?.trim() ?? "",
    });

    revalidatePath("/creances");
    return {
      success: true,
      message: "Créance créée.",
      data: { id: creance._id.toString(), reference: creance.reference },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur lors de la création de la créance." };
  }
}

/* ───── Modification ───── */

export async function updateCreance(
  id: string,
  data: {
    montant?: number;
    currency?: string;
    dateEcheance?: string;
    status?: CreanceStatus;
    description?: string;
  }
): Promise<ActionResponse<null>> {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    await connectToDb();

    if (!Types.ObjectId.isValid(id)) {
      return { success: false, message: "Identifiant invalide." };
    }

    const creance = await Creance.findOne({
      _id: id,
      tenantId: new Types.ObjectId(tenantId),
    }).lean();
    if (!creance) return { success: false, message: "Créance introuvable." };

    const update: Record<string, unknown> = {};
    if (Number.isFinite(data.montant) && data.montant! > 0) update.montant = data.montant;
    if (isCurrency(data.currency?.toUpperCase())) update.currency = data.currency!.toUpperCase();
    if (data.dateEcheance && !isNaN(new Date(data.dateEcheance).getTime()))
      update.dateEcheance = new Date(data.dateEcheance);
    if (data.status) update.status = data.status;
    if (data.description !== undefined) update.description = data.description.trim();

    await Creance.updateOne({ _id: id }, { $set: update });

    revalidatePath("/creances");
    return { success: true, message: "Créance mise à jour.", data: null };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur lors de la modification de la créance." };
  }
}

/* ───── Marquer recouvrée ───── */

export async function marquerRecouvree(id: string): Promise<ActionResponse<null>> {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    await connectToDb();

    if (!Types.ObjectId.isValid(id)) {
      return { success: false, message: "Identifiant invalide." };
    }

    const result = await Creance.updateOne(
      {
        _id: id,
        tenantId: new Types.ObjectId(tenantId),
        status: "EN_COURS",
      },
      { $set: { status: "RECOUVREE" } }
    );

    if (result.modifiedCount !== 1) {
      return { success: false, message: "Créance introuvable ou non en cours." };
    }

    revalidatePath("/creances");
    return { success: true, message: "Créance marquée comme recouvrée.", data: null };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur recouvrement." };
  }
}

/* ───── Suppression ───── */

export async function deleteCreance(id: string): Promise<ActionResponse<null>> {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    await connectToDb();

    if (!Types.ObjectId.isValid(id)) {
      return { success: false, message: "Identifiant invalide." };
    }

    const result = await Creance.deleteOne({
      _id: id,
      tenantId: new Types.ObjectId(tenantId),
    });

    if (result.deletedCount !== 1) {
      return { success: false, message: "Créance introuvable." };
    }

    revalidatePath("/creances");
    return { success: true, message: "Créance supprimée.", data: null };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur lors de la suppression de la créance." };
  }
}
