"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Types } from "mongoose";

import {
  clearPlatformAdminSession,
  consumeAdminMagicLink,
  adminEmails,
  createAdminMagicLink,
  isAdminEmail,
  getPlatformAdmin,
} from "@/lib/auth/platform-admin";
import { invalidateCache } from "@/lib/cache/redis";
import PlatformPromo from "@/lib/models/PlatformPromo";
import { PUBLIC_PROMOS_CACHE_KEY } from "@/lib/platform/data";
import { PLAN_KEYS, type Plan } from "@/lib/payments/plans";
import { normalizeCode } from "@/lib/payments/pricing";
import { Tenant, User } from "@/lib/models/User";
import Annee from "@/lib/models/Annee";
import { grantPremiumCredits } from "@/lib/payments/flexpay-results";
import connectToDb from "@/lib/utils/db";
import { sendMail } from "@/lib/utils/mail";

export type PlatformActionResponse =
  | { success: true; message: string }
  | { success: false; message: string; errors?: Record<string, string> };

/* ───── Connexion par lien magique ───── */

export async function requestAdminMagicLink(email: string): Promise<PlatformActionResponse> {
  // Même réponse que l'adresse soit autorisée ou non : rien n'est révélé.
  const neutral = { success: true, message: "Si cette adresse est autorisee, un lien de connexion vient d'etre envoye." } as const;
  const normalized = (email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { success: false, message: "Adresse e-mail invalide.", errors: { email: "Adresse e-mail invalide." } };
  }
  if (!isAdminEmail(normalized)) {
    const configured = adminEmails();
    console.warn(
      "[PLATFORM LOGIN] adresse non autorisee",
      configured.length ? `(${configured.length} adresse(s) dans ADMIN_EMAIL, domaine(s) : ${configured.map((e) => e.split("@")[1]).join(", ")})` : "(ADMIN_EMAIL vide ou absent)"
    );
    return neutral;
  }
  try {
    const link = await createAdminMagicLink(normalized, 30);
    const info = await sendMail({
      to: normalized,
      subject: "[ELMES-TEKA] Votre lien de connexion administrateur",
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
  <h2 style="color:#1C2B4B">Connexion au dashboard plateforme</h2>
  <p>Cliquez sur le bouton ci-dessous pour vous connecter. Le lien est valable 30 minutes et ne fonctionne qu'une fois.</p>
  <p><a href="${link}" style="background:#22C55E;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Se connecter</a></p>
  <p style="color:#9ca3af;font-size:12px">Si vous n'avez pas demande ce lien, ignorez ce message.</p>
</div>`,
    });
    console.log("[PLATFORM LOGIN] lien envoye", { accepted: info.accepted?.length ?? 0, rejected: info.rejected?.length ?? 0, response: info.response });
    if (info.rejected?.length) {
      return { success: false, message: "Le serveur mail a refuse l'envoi. Verifiez la configuration EMAIL_*." };
    }
  } catch (error) {
    console.error("[PLATFORM LOGIN] envoi du lien impossible", error);
    return { success: false, message: "Le lien n'a pas pu etre envoye. Reessayez dans un instant." };
  }
  return neutral;
}

/** Consomme le lien (POST, pour que les scanners de liens des messageries ne l'utilisent pas). */
export async function signInWithMagicLink(formData: FormData): Promise<void> {
  const ok = await consumeAdminMagicLink(String(formData.get("token") ?? ""));
  redirect(ok ? "/platform" : "/platform/login?expired=1");
}

export async function logoutPlatformAdmin(): Promise<void> {
  await clearPlatformAdminSession();
  redirect("/platform/login");
}

/* ───── Codes promo plateforme ───── */

export interface PlatformPromoInput {
  code: string;
  label: string;
  reduction: number;
  startsAt: string;
  endsAt: string;
  maxUses: number | null;
  isPublic: boolean;
  /** Packs concernés, au moins un */
  plans: Plan[];
}

/* Les dates saisies (AAAA-MM-JJ) sont des dates de Kinshasa (UTC+1, sans heure d'été). */
const KINSHASA_OFFSET = "+01:00";

function parseKinshasaDay(value: string, endOfDay: boolean): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test((value ?? "").trim())) return new Date(NaN);
  return new Date(`${value.trim()}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}${KINSHASA_OFFSET}`);
}

function validatePromoFields(input: Omit<PlatformPromoInput, "code" | "isPublic">) {
  const label = (input.label ?? "").trim();
  const reduction = Number(input.reduction);
  const startsAt = parseKinshasaDay(input.startsAt, false);
  // La date de fin inclut toute la journée
  const endsAt = parseKinshasaDay(input.endsAt, true);
  const maxUses = input.maxUses === null || input.maxUses === undefined || `${input.maxUses}` === "" ? null : Number(input.maxUses);

  const plans = PLAN_KEYS.filter((key) => Array.isArray(input.plans) && input.plans.includes(key));

  const errors: Record<string, string> = {};
  if (!plans.length) errors.plans = "Choisissez au moins un pack.";
  if (label.length < 2) errors.label = "Donnez un nom a ce code (ex. Conference Kinshasa 2026).";
  if (!Number.isFinite(reduction) || reduction < 1 || reduction > 100) errors.reduction = "Entre 1 et 100 %.";
  if (Number.isNaN(startsAt.getTime())) errors.startsAt = "Date de debut invalide.";
  if (Number.isNaN(endsAt.getTime())) errors.endsAt = "Date de fin invalide.";
  else if (!errors.startsAt && endsAt <= startsAt) errors.endsAt = "La fin doit etre apres le debut.";
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) errors.maxUses = "Nombre entier superieur a 0, ou vide pour illimite.";
  return { errors, values: { label, reduction, startsAt, endsAt, maxUses, plans: plans.length === PLAN_KEYS.length ? [] : plans } };
}

export async function createPlatformPromo(input: PlatformPromoInput): Promise<PlatformActionResponse> {
  try {
    const admin = await getPlatformAdmin();
    if (!admin) return { success: false, message: "Session administrateur expiree." };
    await connectToDb();

    const code = normalizeCode(input.code);
    const { errors, values } = validatePromoFields(input);
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) errors.code = "3 a 30 caracteres : lettres, chiffres, - ou _.";
    if (Object.keys(errors).length) return { success: false, message: "Certaines informations sont invalides.", errors };

    if (await PlatformPromo.exists({ code })) {
      return { success: false, message: "Ce code existe deja.", errors: { code: "Ce code existe deja." } };
    }

    await PlatformPromo.create({ code, ...values, isPublic: Boolean(input.isPublic), createdBy: admin.email });
    await invalidateCache(PUBLIC_PROMOS_CACHE_KEY);
    revalidatePath("/platform/promos");
    revalidatePath("/", "layout");
    return { success: true, message: `Code ${code} cree.` };
  } catch (error: any) {
    return { success: false, message: error.message || "Creation impossible." };
  }
}

/** Modifie un code existant (le code lui-même et ses utilisations ne changent pas). */
export async function updatePlatformPromo(id: string, input: Omit<PlatformPromoInput, "code">): Promise<PlatformActionResponse> {
  try {
    if (!(await getPlatformAdmin())) return { success: false, message: "Session administrateur expiree." };
    await connectToDb();
    if (!Types.ObjectId.isValid(id)) return { success: false, message: "Code invalide." };
    const { errors, values } = validatePromoFields(input);
    if (Object.keys(errors).length) return { success: false, message: "Certaines informations sont invalides.", errors };
    const result = await PlatformPromo.updateOne({ _id: id }, { $set: { ...values, isPublic: Boolean(input.isPublic) } });
    if (!result.matchedCount) return { success: false, message: "Code introuvable." };
    await invalidateCache(PUBLIC_PROMOS_CACHE_KEY);
    revalidatePath("/platform/promos");
    revalidatePath("/", "layout");
    return { success: true, message: "Code mis a jour." };
  } catch (error: any) {
    return { success: false, message: error.message || "Mise a jour impossible." };
  }
}

export async function updatePlatformPromoFlags(
  id: string,
  flags: { status?: "ACTIVE" | "INACTIVE"; isPublic?: boolean }
): Promise<PlatformActionResponse> {
  try {
    if (!(await getPlatformAdmin())) return { success: false, message: "Session administrateur expiree." };
    await connectToDb();
    if (!Types.ObjectId.isValid(id)) return { success: false, message: "Code invalide." };
    const set: Record<string, unknown> = {};
    if (flags.status === "ACTIVE" || flags.status === "INACTIVE") set.status = flags.status;
    if (typeof flags.isPublic === "boolean") set.isPublic = flags.isPublic;
    const result = await PlatformPromo.updateOne({ _id: id }, { $set: set });
    if (!result.matchedCount) return { success: false, message: "Code introuvable." };
    await invalidateCache(PUBLIC_PROMOS_CACHE_KEY);
    revalidatePath("/platform/promos");
    revalidatePath("/", "layout");
    return { success: true, message: "Code mis a jour." };
  } catch (error: any) {
    return { success: false, message: error.message || "Mise a jour impossible." };
  }
}

/* =========================================================
   GESTION DES TENANTS (admin plateforme)
========================================================= */

/** Met à jour l'email d'un compte tenant (récupération de compte). */
export async function adminUpdateTenantEmail(
  tenantId: string,
  newEmail: string
): Promise<PlatformActionResponse> {
  try {
    if (!(await getPlatformAdmin())) return { success: false, message: "Session administrateur expirée." };
    if (!Types.ObjectId.isValid(tenantId)) return { success: false, message: "Tenant invalide." };
    const email = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { success: false, message: "Adresse e-mail invalide." };
    }
    await connectToDb();
    const tenant = await Tenant.findById(tenantId).select("userId email").lean();
    if (!tenant) return { success: false, message: "Tenant introuvable." };

    if (tenant.email !== email) {
      const taken = await User.exists({ email, _id: { $ne: tenant.userId } }).lean();
      if (taken) return { success: false, message: "Cette adresse e-mail est déjà utilisée." };
    }

    await Promise.all([
      User.updateOne({ _id: tenant.userId }, { $set: { email } }),
      Tenant.updateOne({ _id: tenantId }, { $set: { email } }),
    ]);

    revalidatePath("/platform/tenants");
    return { success: true, message: "Email mis à jour avec succès." };
  } catch (error: any) {
    return { success: false, message: error.message || "Mise à jour impossible." };
  }
}

/** Change le plan d'un exercice (et met à jour preferredPlan du tenant). */
export async function adminUpdateTenantPlan(
  tenantId: string,
  anneeId: string,
  plan: "STARTER" | "BUSINESS" | "PREMIUM"
): Promise<PlatformActionResponse> {
  try {
    if (!(await getPlatformAdmin())) return { success: false, message: "Session administrateur expirée." };
    if (!Types.ObjectId.isValid(tenantId) || !Types.ObjectId.isValid(anneeId)) {
      return { success: false, message: "Identifiants invalides." };
    }
    await connectToDb();
    const annee = await Annee.findOne({ _id: anneeId, tenantId }).select("_id status provider.status").lean();
    if (!annee) return { success: false, message: "Exercice introuvable." };
    if (annee.status !== "ACTIVE" || annee.provider?.status !== "PAID") {
      return { success: false, message: "Impossible de changer le plan : l'exercice n'est pas payé." };
    }

    await Annee.updateOne({ _id: anneeId }, { $set: { plan } });
    if (plan === "PREMIUM") await grantPremiumCredits({ _id: anneeId, tenantId });
    await Tenant.updateOne({ _id: tenantId }, { $set: { preferredPlan: plan } });

    revalidatePath("/platform/tenants");
    return { success: true, message: `Plan mis à jour : ${plan}.` };
  } catch (error: any) {
    return { success: false, message: error.message || "Mise à jour impossible." };
  }
}

/** Suspend ou réactive un compte tenant (User + Tenant). */
export async function adminUpdateTenantStatus(
  tenantId: string,
  status: "ACTIVE" | "SUSPENDED"
): Promise<PlatformActionResponse> {
  try {
    if (!(await getPlatformAdmin())) return { success: false, message: "Session administrateur expirée." };
    if (!Types.ObjectId.isValid(tenantId)) return { success: false, message: "Tenant invalide." };
    await connectToDb();
    const tenant = await Tenant.findById(tenantId).select("userId").lean();
    if (!tenant) return { success: false, message: "Tenant introuvable." };

    await Promise.all([
      Tenant.updateOne({ _id: tenantId }, { $set: { status } }),
      User.updateOne({ _id: tenant.userId }, { $set: { status } }),
    ]);

    revalidatePath("/platform/tenants");
    return { success: true, message: status === "ACTIVE" ? "Compte réactivé." : "Compte suspendu." };
  } catch (error: any) {
    return { success: false, message: error.message || "Mise à jour impossible." };
  }
}
