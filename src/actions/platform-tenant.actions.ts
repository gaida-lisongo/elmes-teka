"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { getPlatformAdmin } from "@/lib/auth/platform-admin";
import { hashPassword } from "@/lib/auth/password";
import { exercicePeriod, overlapMatch, periodError } from "@/lib/business/exercice";
import Annee from "@/lib/models/Annee";
import Product from "@/lib/models/Product";
import Store from "@/lib/models/Store";
import { Saler, Tenant, User } from "@/lib/models/User";
import { applyAnneePayment, grantPremiumCredits, newAiCredits, recordPromoUse, releaseAnneePromoClaim } from "@/lib/payments/flexpay-results";
import { isPlan } from "@/lib/payments/plans";
import { createStoreWithinPlan } from "@/lib/payments/store-access";
import connectToDb from "@/lib/utils/db";
import { checkStatus } from "@/lib/utils/payment.service";

/*
 * Actions de l'administrateur plateforme sur un compte tenant.
 * Chaque action : getPlatformAdmin() → ids valides → tenant existant → ressource re-vérifiée en base
 * comme appartenant au tenant ciblé (jamais d'id client pris tel quel).
 */

export type TenantActionResponse<T = undefined> =
  | { success: true; message: string; data?: T }
  | { success: false; message: string; errors?: Record<string, string> };

const fail = (message: string, errors?: Record<string, string>): TenantActionResponse<never> => ({ success: false, message, errors });
const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

type Guard = { ok: true; admin: { email: string }; tenantOid: Types.ObjectId } | { ok: false; res: TenantActionResponse<never> };

async function guard(tenantId: string, ...ids: string[]): Promise<Guard> {
  const admin = await getPlatformAdmin();
  if (!admin) return { ok: false, res: fail("Session administrateur expirée.") };
  if (![tenantId, ...ids].every((id) => typeof id === "string" && Types.ObjectId.isValid(id))) {
    return { ok: false, res: fail("Identifiants invalides.") };
  }
  await connectToDb();
  const tenant = await Tenant.findById(tenantId).select("_id").lean();
  if (!tenant) return { ok: false, res: fail("Entreprise introuvable.") };
  return { ok: true, admin, tenantOid: new Types.ObjectId(tenantId) };
}

function refresh(tenantId: string) {
  revalidatePath(`/platform/tenants/${tenantId}`);
  revalidatePath("/platform/tenants");
  revalidatePath("/platform/paiements");
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function passwordError(pw: string): string | null {
  if (!pw || pw.length < 8) return "Le mot de passe doit contenir au moins 8 caractères.";
  if (!/[A-Z]/.test(pw)) return "Le mot de passe doit contenir une majuscule.";
  if (!/[a-z]/.test(pw)) return "Le mot de passe doit contenir une minuscule.";
  if (!/\d/.test(pw)) return "Le mot de passe doit contenir un chiffre.";
  return null;
}

/* ───────────── Boutiques ───────────── */

export async function adminCreateStore(tenantId: string, input: { designation: string; description: string }): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId);
    if (!g.ok) return g.res;
    const designation = (input.designation ?? "").trim();
    const description = (input.description ?? "").trim();
    const errors: Record<string, string> = {};
    if (designation.length < 2) errors.designation = "La désignation est requise.";
    if (description.length < 2) errors.description = "La description est requise.";
    if (Object.keys(errors).length) return fail("Champs invalides.", errors);

    let reference = "";
    for (let i = 0; i < 10 && !reference; i++) {
      const ref = `ST-${randomBytes(4).toString("hex").toUpperCase()}`;
      if (!(await Store.exists({ reference: ref }))) reference = ref;
    }
    if (!reference) return fail("Impossible de générer une référence.");

    await createStoreWithinPlan(tenantId, { designation, description, reference });
    refresh(tenantId);
    return { success: true, message: "Boutique créée." };
  } catch (e) {
    return fail(errMsg(e, "Création impossible."));
  }
}

export async function adminUpdateStore(
  tenantId: string,
  storeId: string,
  input: { designation?: string; description?: string; status?: "ACTIVE" | "INACTIVE" }
): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId, storeId);
    if (!g.ok) return g.res;
    const set: Record<string, string> = {};
    if (input.designation !== undefined) {
      if (input.designation.trim().length < 2) return fail("Désignation trop courte.", { designation: "Minimum 2 caractères." });
      set.designation = input.designation.trim();
    }
    if (input.description !== undefined) {
      if (input.description.trim().length < 2) return fail("Description trop courte.", { description: "Minimum 2 caractères." });
      set.description = input.description.trim();
    }
    if (input.status !== undefined) {
      if (!["ACTIVE", "INACTIVE"].includes(input.status)) return fail("Statut invalide.");
      set.status = input.status;
    }
    if (!Object.keys(set).length) return fail("Aucune modification.");
    const res = await Store.updateOne({ _id: storeId, tenantId: g.tenantOid, status: { $ne: "ARCHIVED" } }, { $set: set });
    if (!res.matchedCount) return fail("Boutique introuvable ou archivée.");
    refresh(tenantId);
    return { success: true, message: "Boutique mise à jour." };
  } catch (e) {
    return fail(errMsg(e, "Mise à jour impossible."));
  }
}

export async function adminArchiveStore(tenantId: string, storeId: string): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId, storeId);
    if (!g.ok) return g.res;
    const res = await Store.updateOne({ _id: storeId, tenantId: g.tenantOid }, { $set: { status: "ARCHIVED" } });
    if (!res.matchedCount) return fail("Boutique introuvable.");
    refresh(tenantId);
    return { success: true, message: "Boutique archivée." };
  } catch (e) {
    return fail(errMsg(e, "Archivage impossible."));
  }
}

/* ───────────── Vendeurs ───────────── */

export async function adminCreateSaler(
  tenantId: string,
  input: { pseudo: string; telephone: string; email: string; password: string; storeId?: string | null }
): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId);
    if (!g.ok) return g.res;
    const errors: Record<string, string> = {};
    const pseudo = (input.pseudo ?? "").trim();
    const telephone = (input.telephone ?? "").replace(/[^\d+]/g, "");
    const email = (input.email ?? "").trim().toLowerCase();
    if (pseudo.length < 2) errors.pseudo = "Au moins 2 caractères.";
    if (telephone.length < 8) errors.telephone = "Numéro invalide.";
    if (!EMAIL_RE.test(email)) errors.email = "Adresse e-mail invalide.";
    const pwErr = passwordError(input.password);
    if (pwErr) errors.password = pwErr;
    if (Object.keys(errors).length) return fail("Champs invalides.", errors);

    let storeOid: Types.ObjectId | null = null;
    if (input.storeId) {
      if (!Types.ObjectId.isValid(input.storeId)) return fail("Boutique invalide.");
      const store = await Store.findOne({ _id: input.storeId, tenantId: g.tenantOid, status: { $ne: "ARCHIVED" } }).select("_id").lean();
      if (!store) return fail("Boutique introuvable.");
      storeOid = store._id;
    }

    if (await User.exists({ $or: [{ email }, { telephone }] })) return fail("Un utilisateur avec cet e-mail ou ce téléphone existe déjà.");

    const user = await User.create({
      pseudo,
      telephone,
      email,
      secure: await hashPassword(input.password),
      matricule: `SAL-${new Date().getFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`,
      status: "ACTIVE",
    });
    await Saler.create({ userId: user._id, tenantId: g.tenantOid, storeId: storeOid, status: "ACTIVE" });
    refresh(tenantId);
    return { success: true, message: "Vendeur créé." };
  } catch (e) {
    return fail(errMsg(e, "Création impossible."));
  }
}

/** storeId = null retire le vendeur de sa boutique. */
export async function adminAssignSaler(tenantId: string, salerId: string, storeId: string | null): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId, salerId, ...(storeId ? [storeId] : []));
    if (!g.ok) return g.res;
    let storeOid: Types.ObjectId | null = null;
    if (storeId) {
      const store = await Store.findOne({ _id: storeId, tenantId: g.tenantOid, status: { $ne: "ARCHIVED" } }).select("_id").lean();
      if (!store) return fail("Boutique introuvable.");
      storeOid = store._id;
    }
    const res = await Saler.updateOne({ _id: salerId, tenantId: g.tenantOid }, { $set: { storeId: storeOid } });
    if (!res.matchedCount) return fail("Vendeur introuvable.");
    refresh(tenantId);
    return { success: true, message: storeOid ? "Vendeur affecté à la boutique." : "Vendeur retiré de la boutique." };
  } catch (e) {
    return fail(errMsg(e, "Affectation impossible."));
  }
}

export async function adminSetSalerStatus(tenantId: string, salerId: string, status: "ACTIVE" | "SUSPENDED"): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId, salerId);
    if (!g.ok) return g.res;
    if (!["ACTIVE", "SUSPENDED"].includes(status)) return fail("Statut invalide.");
    const saler = await Saler.findOneAndUpdate({ _id: salerId, tenantId: g.tenantOid }, { $set: { status } }).select("userId").lean();
    if (!saler) return fail("Vendeur introuvable.");
    await User.updateOne({ _id: saler.userId }, { $set: { status } });
    refresh(tenantId);
    return { success: true, message: status === "ACTIVE" ? "Vendeur réactivé." : "Vendeur suspendu." };
  } catch (e) {
    return fail(errMsg(e, "Changement de statut impossible."));
  }
}

export async function adminDeleteSaler(tenantId: string, salerId: string): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId, salerId);
    if (!g.ok) return g.res;
    const saler = await Saler.findOneAndDelete({ _id: salerId, tenantId: g.tenantOid }).select("userId").lean();
    if (!saler) return fail("Vendeur introuvable.");
    // Le compte utilisateur est désactivé (les transactions passées gardent leur référence).
    await User.updateOne({ _id: saler.userId }, { $set: { status: "INACTIVE" } });
    refresh(tenantId);
    return { success: true, message: "Vendeur supprimé." };
  } catch (e) {
    return fail(errMsg(e, "Suppression impossible."));
  }
}

/** Génère un mot de passe temporaire, le hashe et le renvoie une seule fois en clair à l'administrateur. */
export async function adminResetSalerPassword(tenantId: string, salerId: string): Promise<TenantActionResponse<{ password: string }>> {
  try {
    const g = await guard(tenantId, salerId);
    if (!g.ok) return g.res;
    const saler = await Saler.findOne({ _id: salerId, tenantId: g.tenantOid }).select("userId").lean();
    if (!saler) return fail("Vendeur introuvable.");
    const password = `Tk${randomBytes(5).toString("hex")}9A`;
    await User.updateOne({ _id: saler.userId }, { $set: { secure: await hashPassword(password) } });
    return { success: true, message: "Mot de passe réinitialisé. Communiquez-le au vendeur.", data: { password } };
  } catch (e) {
    return fail(errMsg(e, "Réinitialisation impossible."));
  }
}

/* ───────────── Produits ───────────── */

export async function adminUpdateProduct(
  tenantId: string,
  productId: string,
  input: { designation?: string; categorie?: string; status?: "ACTIVE" | "INACTIVE" | "ARCHIVED" }
): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId, productId);
    if (!g.ok) return g.res;
    const set: Record<string, string> = {};
    if (input.designation !== undefined) {
      if (input.designation.trim().length < 2) return fail("Désignation trop courte.", { designation: "Minimum 2 caractères." });
      set.designation = input.designation.trim();
    }
    if (input.categorie !== undefined) {
      if (input.categorie.trim().length < 2) return fail("Catégorie trop courte.", { categorie: "Minimum 2 caractères." });
      set.categorie = input.categorie.trim();
    }
    if (input.status !== undefined) {
      if (!["ACTIVE", "INACTIVE", "ARCHIVED"].includes(input.status)) return fail("Statut invalide.");
      set.status = input.status;
    }
    if (!Object.keys(set).length) return fail("Aucune modification.");
    const res = await Product.updateOne({ _id: productId, tenantId: g.tenantOid }, { $set: set });
    if (!res.matchedCount) return fail("Produit introuvable.");
    refresh(tenantId);
    return { success: true, message: "Produit mis à jour." };
  } catch (e) {
    return fail(errMsg(e, "Mise à jour impossible."));
  }
}

/* ───────────── Paiements et exercices ───────────── */

function cleanNote(note: string): string | null {
  const n = (note ?? "").trim();
  return n.length >= 5 ? n.slice(0, 500) : null;
}

/** Valide à la main un exercice en attente/échoué (FlexPay indisponible). Idempotent : ne s'applique qu'une fois. */
export async function adminValidatePaymentManually(
  tenantId: string,
  anneeId: string,
  input: { note: string; confirm: boolean }
): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId, anneeId);
    if (!g.ok) return g.res;
    if (input.confirm !== true) return fail("Confirmation requise.");
    const note = cleanNote(input.note);
    if (!note) return fail("Une note d'au moins 5 caractères est obligatoire.", { note: "Indiquez la raison et la preuve du paiement." });

    const now = new Date();
    const before = await Annee.findOneAndUpdate(
      { _id: anneeId, tenantId: g.tenantOid, status: "PENDING", "provider.status": { $in: ["PENDING", "FAILED"] } },
      {
        $set: {
          status: "ACTIVE",
          "provider.status": "PAID",
          "provider.paidAt": now,
          "provider.message": `Validé manuellement par ${g.admin.email}.`,
          "provider.manual": { by: g.admin.email, at: now, note },
        },
      },
      { new: false }
    )
      .select("provider plan")
      .lean();
    if (!before) return fail("Exercice introuvable ou déjà traité (statut actif, clôturé ou payé).");

    if (before.plan === "PREMIUM") await grantPremiumCredits({ _id: anneeId, tenantId: g.tenantOid });
    if (!before.provider?.promoClaimed) await recordPromoUse(before.provider?.promoCode);
    await Tenant.updateOne(
      { _id: g.tenantOid, $or: [{ activeAnneeId: null }, { activeAnneeId: { $exists: false } }] },
      { $set: { activeAnneeId: before._id } }
    );
    refresh(tenantId);
    return { success: true, message: "Paiement validé manuellement, exercice activé." };
  } catch (e) {
    return fail(errMsg(e, "Validation impossible."));
  }
}

/** Annule un paiement en attente (PENDING → FAILED) ou le ré-ouvre (FAILED → PENDING). */
export async function adminSetPaymentState(tenantId: string, anneeId: string, action: "CANCEL" | "REOPEN"): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId, anneeId);
    if (!g.ok) return g.res;
    const from = action === "CANCEL" ? "PENDING" : "FAILED";
    const to = action === "CANCEL" ? "FAILED" : "PENDING";
    if (action !== "CANCEL" && action !== "REOPEN") return fail("Action invalide.");
    const res = await Annee.updateOne(
      { _id: anneeId, tenantId: g.tenantOid, status: "PENDING", "provider.status": from },
      { $set: { "provider.status": to, "provider.message": action === "CANCEL" ? `Annulé par ${g.admin.email}.` : `Ré-ouvert par ${g.admin.email}.` } }
    );
    if (!res.matchedCount) return fail("Paiement introuvable ou dans un autre état.");
    if (action === "CANCEL") await releaseAnneePromoClaim(anneeId);
    refresh(tenantId);
    return { success: true, message: action === "CANCEL" ? "Paiement annulé." : "Paiement ré-ouvert." };
  } catch (e) {
    return fail(errMsg(e, "Action impossible."));
  }
}

/** Interroge FlexPay et applique le résultat (logique existante applyAnneePayment). */
export async function adminVerifyFlexpayPayment(tenantId: string, anneeId: string): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId, anneeId);
    if (!g.ok) return g.res;
    const annee = await Annee.findOne({ _id: anneeId, tenantId: g.tenantOid }).select("status provider.orderNumber").lean();
    if (!annee) return fail("Exercice introuvable.");
    if (annee.status === "ACTIVE") return { success: true, message: "Exercice déjà actif." };
    if (annee.status !== "PENDING" || !annee.provider?.orderNumber) return fail("Aucune commande FlexPay à vérifier pour cet exercice.");

    const result = await checkStatus(annee.provider.orderNumber);
    if (!result.success) return fail(result.error ?? "FlexPay est injoignable.");
    if (result.reference && result.reference !== `ANNEE-${anneeId}`) return fail("Transaction différente de celle de cet exercice.");

    const applied = await applyAnneePayment(anneeId, result, tenantId);
    if (applied.state === "PAID") {
      await Tenant.updateOne(
        { _id: g.tenantOid, $or: [{ activeAnneeId: null }, { activeAnneeId: { $exists: false } }] },
        { $set: { activeAnneeId: annee._id } }
      );
    }
    refresh(tenantId);
    return { success: true, message: applied.message };
  } catch (e) {
    return fail(errMsg(e, "Vérification impossible."));
  }
}

/** Ajoute un exercice offert (montant 0, actif et payé) à un tenant. */
export async function adminGrantAnnee(
  tenantId: string,
  input: { debut: string; plan: string; note: string }
): Promise<TenantActionResponse> {
  try {
    const g = await guard(tenantId);
    if (!g.ok) return g.res;
    const period = exercicePeriod(input.debut);
    const invalid = period ? periodError(period) : "Choisissez le mois et l'année de début.";
    if (!period || invalid) return fail("Période invalide.", { debut: invalid ?? "" });
    if (!isPlan(input.plan)) return fail("Plan invalide.", { plan: "Choisissez un plan." });
    const note = cleanNote(input.note);
    if (!note) return fail("Une note d'au moins 5 caractères est obligatoire.", { note: "Indiquez la raison de cette gratuité." });

    const { debut, fin, slug, label } = period;
    if (await Annee.exists({ tenantId: g.tenantOid, ...overlapMatch(period) })) {
      return fail("Un exercice existe déjà sur cette période.", { debut: "Un exercice existe déjà sur cette période." });
    }

    const now = new Date();
    const annee = await Annee.create({
      plan: input.plan,
      tenantId: g.tenantOid,
      debut,
      fin,
      slug,
      status: "ACTIVE",
      ...(input.plan === "PREMIUM" ? { aiCredits: newAiCredits(now) } : {}),
      provider: {
        name: "FLEXPAY",
        orderNumber: null,
        message: `Exercice offert par l'administration (${g.admin.email}).`,
        status: "PAID",
        amount: 0,
        currency: "USD",
        paidAt: now,
        manual: { by: g.admin.email, at: now, note },
      },
    });
    await Tenant.updateOne(
      { _id: g.tenantOid, $or: [{ activeAnneeId: null }, { activeAnneeId: { $exists: false } }] },
      { $set: { activeAnneeId: annee._id } }
    );
    refresh(tenantId);
    return { success: true, message: `Exercice ${label} offert et activé.` };
  } catch (e) {
    return fail(errMsg(e, "Création impossible."));
  }
}
