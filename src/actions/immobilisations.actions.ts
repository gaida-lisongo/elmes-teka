"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { Types } from "mongoose";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import { requirePaidSubscription } from "@/lib/payments/subscription-access";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import connectToDb from "@/lib/utils/db";
import Immobilisation from "@/lib/models/Immobilisation";
import Store from "@/lib/models/Store";
import Annee from "@/lib/models/Annee";
import { straightLineNetValue } from "@/lib/business/rules";
import type {
  ImmobilisationCategorie,
  ImmobilisationStatus,
} from "@/lib/models/Immobilisation";

export type ActionResponse<T = undefined> =
  | { success: true; message: string; data: T }
  | { success: false; message: string; errors?: Record<string, string> };

export interface ImmobilisationListItem {
  id: string;
  designation: string;
  categorie: ImmobilisationCategorie;
  valeurAchat: number;
  valeurNette: number;
  currency: "USD" | "CDF";
  dureeVieAns: number;
  dateAcquisition: string;
  reference: string;
  status: ImmobilisationStatus;
  description: string;
  shopId: string;
  anneeId: string;
  createdAt: string;
}

const IMMO_CATEGORIES: ImmobilisationCategorie[] = [
  "MOBILIER",
  "MATERIEL",
  "VEHICULE",
  "IMMEUBLE",
  "AUTRE",
];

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

export async function getImmobilisations(
  anneeId: string,
  shopId?: string
): Promise<ActionResponse<ImmobilisationListItem[]>> {
  try {
    const { tenantId } = await requireTenantSession();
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
    // Anciens biens sans devise : lus comme CDF, ils doivent aussi apparaître en préférence CDF.
    if (scope.match.currency === "CDF") match.currency = { $in: ["CDF", null] };
    if (shopId && Types.ObjectId.isValid(shopId)) {
      match.shopId = new Types.ObjectId(shopId);
    }

    const [items, annee] = await Promise.all([
      Immobilisation.find(match).sort({ createdAt: -1 }).lean(),
      Annee.findOne({ _id: new Types.ObjectId(anneeId), tenantId: new Types.ObjectId(tenantId) }).select("fin").lean(),
    ]);

    // Valeur arrêtée à la fin de l'exercice affiché s'il est terminé (un exercice clôturé ne
    // change plus de valeur chaque jour), sinon à aujourd'hui.
    const today = new Date();
    const now = annee?.fin && new Date(annee.fin) < today ? new Date(annee.fin) : today;

    return {
      success: true,
      message: "Liste récupérée.",
      data: items.map((immo) => {
        const currency = immo.currency === "USD" ? "USD" : "CDF";
        // Amortissement linéaire (src/lib/business/rules.ts) : pas de « plus-value » avant
        // l'acquisition, 0 pour un bien amorti ou cédé, arrondi dans la devise.
        const valeurNette = straightLineNetValue({
          valeurAchat: immo.valeurAchat,
          dureeVieAns: immo.dureeVieAns,
          dateAcquisition: immo.dateAcquisition,
          status: immo.status,
          currency,
          now,
        });

        return {
          id: immo._id.toString(),
          designation: immo.designation,
          categorie: immo.categorie,
          valeurAchat: immo.valeurAchat,
          valeurNette,
          currency,
          dureeVieAns: immo.dureeVieAns,
          dateAcquisition: immo.dateAcquisition.toISOString(),
          reference: immo.reference,
          status: immo.status,
          description: immo.description ?? "",
          shopId: immo.shopId.toString(),
          anneeId: immo.anneeId.toString(),
          createdAt: immo.createdAt.toISOString(),
        };
      }),
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur lors du chargement de la liste." };
  }
}

/* ───── Création ───── */

export async function createImmobilisation(data: {
  shopId: string;
  anneeId: string;
  designation: string;
  categorie: ImmobilisationCategorie;
  valeurAchat: number;
  currency?: "USD" | "CDF";
  dureeVieAns: number;
  dateAcquisition: string;
  description?: string;
}): Promise<ActionResponse<{ id: string; reference: string }>> {
  try {
    const { tenantId, userId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    await connectToDb();

    const scope = await resolveScope(tenantId, data.shopId, data.anneeId);
    if (!scope.success) return scope;

    const errors: Record<string, string> = {};
    if (!data.designation?.trim()) errors.designation = "La désignation est obligatoire.";
    if (!data.categorie || !IMMO_CATEGORIES.includes(data.categorie))
      errors.categorie = "La catégorie est invalide.";
    if (!Number.isFinite(data.valeurAchat) || data.valeurAchat <= 0)
      errors.valeurAchat = "La valeur d'achat doit être supérieure à 0.";
    if (data.currency !== undefined && data.currency !== "USD" && data.currency !== "CDF")
      errors.currency = "La devise doit être USD ou CDF.";
    if (!Number.isInteger(data.dureeVieAns) || data.dureeVieAns < 1)
      errors.dureeVieAns = "La durée de vie doit être d'au moins 1 an.";
    if (!data.dateAcquisition || isNaN(new Date(data.dateAcquisition).getTime()))
      errors.dateAcquisition = "La date d'acquisition est invalide.";

    if (Object.keys(errors).length > 0) {
      return {
        success: false,
        message: Object.values(errors)[0] ?? "Champs invalides.",
        errors,
      };
    }

    const reference = ref("IMM");

    const immo = await Immobilisation.create({
      tenantId: new Types.ObjectId(tenantId),
      shopId: scope.data.storeOid,
      anneeId: scope.data.anneeOid,
      agentId: new Types.ObjectId(userId),
      designation: data.designation.trim(),
      categorie: data.categorie,
      valeurAchat: data.valeurAchat,
      currency: data.currency === "USD" ? "USD" : "CDF",
      dureeVieAns: data.dureeVieAns,
      dateAcquisition: new Date(data.dateAcquisition),
      reference,
      status: "ACTIF",
      description: data.description?.trim() ?? "",
    });

    revalidatePath("/immobilisations");
    return {
      success: true,
      message: "Immobilisation créée.",
      data: { id: immo._id.toString(), reference: immo.reference },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur lors de la création de l'immobilisation." };
  }
}

/* ───── Modification ───── */

export async function updateImmobilisation(
  id: string,
  data: {
    designation?: string;
    categorie?: ImmobilisationCategorie;
    valeurAchat?: number;
    currency?: "USD" | "CDF";
    dureeVieAns?: number;
    dateAcquisition?: string;
    status?: ImmobilisationStatus;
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

    const immo = await Immobilisation.findOne({
      _id: id,
      tenantId: new Types.ObjectId(tenantId),
    }).lean();
    if (!immo) return { success: false, message: "Immobilisation introuvable." };

    const errors: Record<string, string> = {};
    if (data.designation !== undefined && !data.designation.trim())
      errors.designation = "La désignation est obligatoire.";
    if (data.categorie !== undefined && !IMMO_CATEGORIES.includes(data.categorie))
      errors.categorie = "La catégorie est invalide.";
    if (
      data.valeurAchat !== undefined &&
      (!Number.isFinite(data.valeurAchat) || data.valeurAchat <= 0)
    )
      errors.valeurAchat = "La valeur d'achat doit être supérieure à 0.";
    if (data.currency !== undefined && data.currency !== "USD" && data.currency !== "CDF")
      errors.currency = "La devise doit être USD ou CDF.";
    if (
      data.dureeVieAns !== undefined &&
      (!Number.isInteger(data.dureeVieAns) || data.dureeVieAns < 1)
    )
      errors.dureeVieAns = "La durée de vie doit être d'au moins 1 an.";
    if (
      data.dateAcquisition !== undefined &&
      isNaN(new Date(data.dateAcquisition).getTime())
    )
      errors.dateAcquisition = "La date d'acquisition est invalide.";
    if (Object.keys(errors).length > 0) {
      return {
        success: false,
        message: Object.values(errors)[0] ?? "Champs invalides.",
        errors,
      };
    }

    const update: Record<string, unknown> = {};
    if (data.designation) update.designation = data.designation.trim();
    if (data.categorie) update.categorie = data.categorie;
    if (data.valeurAchat !== undefined) update.valeurAchat = data.valeurAchat;
    if (data.currency !== undefined) update.currency = data.currency;
    if (data.dureeVieAns !== undefined) update.dureeVieAns = data.dureeVieAns;
    if (data.dateAcquisition) update.dateAcquisition = new Date(data.dateAcquisition);
    if (data.status) update.status = data.status;
    if (data.description !== undefined) update.description = data.description.trim();

    await Immobilisation.updateOne({ _id: id }, { $set: update });

    revalidatePath("/immobilisations");
    return { success: true, message: "Immobilisation mise à jour.", data: null };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur lors de la modification de l'immobilisation." };
  }
}

/* ───── Suppression ───── */

export async function deleteImmobilisation(id: string): Promise<ActionResponse<null>> {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    await connectToDb();

    if (!Types.ObjectId.isValid(id)) {
      return { success: false, message: "Identifiant invalide." };
    }

    const result = await Immobilisation.deleteOne({
      _id: id,
      tenantId: new Types.ObjectId(tenantId),
    });

    if (result.deletedCount !== 1) {
      return { success: false, message: "Immobilisation introuvable." };
    }

    revalidatePath("/immobilisations");
    return { success: true, message: "Immobilisation supprimée.", data: null };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur lors de la suppression de l'immobilisation." };
  }
}
