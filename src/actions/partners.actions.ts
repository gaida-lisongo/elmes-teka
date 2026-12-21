"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { hashPassword } from "@/lib/auth/password";
import { requirePlatformAdmin } from "@/lib/auth/platform-admin";
import Annee from "@/lib/models/Annee";
import FinancingAccessLog from "@/lib/models/FinancingAccessLog";
import FinancingShare from "@/lib/models/FinancingShare";
import Partner from "@/lib/models/Partner";
import PartnerAccount from "@/lib/models/PartnerAccount";
import { PARTNER_STATUSES, PARTNER_TYPES, type IPartner } from "@/lib/partners/constants";
import type { ActionResult } from "@/lib/utils/action-result";
import connectToDb from "@/lib/utils/db";

/* ───── Partenaires (administrateur ELMES) ───── */

export interface PartnerInput {
  institutionName: string;
  type: string;
  bccAgrement: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  notes: string;
}

export interface PartnerRow {
  id: string;
  institutionName: string;
  type: IPartner["type"];
  bccAgrement: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  status: IPartner["status"];
  notes: string;
  createdAt: string;
}

function toRow(doc: { _id: Types.ObjectId } & Omit<IPartner, "createdAt" | "updatedAt"> & { createdAt: Date }): PartnerRow {
  return {
    id: doc._id.toString(),
    institutionName: doc.institutionName,
    type: doc.type,
    bccAgrement: doc.bccAgrement,
    contactName: doc.contactName,
    contactEmail: doc.contactEmail,
    contactPhone: doc.contactPhone,
    status: doc.status,
    notes: doc.notes,
    createdAt: doc.createdAt.toISOString(),
  };
}

function parsePartnerInput(input: PartnerInput) {
  const errors: Record<string, string> = {};
  const institutionName = (input.institutionName ?? "").trim();
  const type = input.type as IPartner["type"];
  const bccAgrement = (input.bccAgrement ?? "").trim() || "à vérifier";
  const contactName = (input.contactName ?? "").trim();
  const contactEmail = (input.contactEmail ?? "").trim().toLowerCase();
  const contactPhone = (input.contactPhone ?? "").trim();
  const notes = (input.notes ?? "").trim().slice(0, 2000);

  if (institutionName.length < 2 || institutionName.length > 150) {
    errors.institutionName = "Entre 2 et 150 caractères.";
  }
  if (!PARTNER_TYPES.includes(type)) errors.type = "Choisissez un type d'institution.";
  if (contactName.length < 2 || contactName.length > 120) {
    errors.contactName = "Indiquez le nom du contact (2 caractères minimum).";
  }
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    errors.contactEmail = "Adresse email invalide.";
  }
  if (!contactEmail && !contactPhone) {
    errors.contactPhone = "Indiquez au moins un email ou un téléphone de contact.";
  }

  return {
    errors,
    fields: {
      institutionName,
      type,
      bccAgrement: bccAgrement.slice(0, 150),
      contactName,
      contactEmail: contactEmail.slice(0, 180),
      contactPhone: contactPhone.slice(0, 30),
      notes,
    },
  };
}

export async function listPartners(): Promise<PartnerRow[]> {
  await requirePlatformAdmin();
  await connectToDb();
  const partners = await Partner.find().sort({ createdAt: -1 }).limit(500).lean();
  return partners.map(toRow);
}

export async function createPartner(input: PartnerInput): Promise<ActionResult<{ id: string }>> {
  await requirePlatformAdmin();
  await connectToDb();
  const { errors, fields } = parsePartnerInput(input);
  if (Object.keys(errors).length) return { success: false, message: "Vérifiez les champs indiqués.", errors };
  const partner = await Partner.create({ ...fields, status: "EN_ATTENTE" });
  revalidatePath("/platform/partenaires");
  return { success: true, message: "Partenaire initialisé.", data: { id: partner._id.toString() } };
}

export async function updatePartnerDetails(id: string, input: PartnerInput): Promise<ActionResult<null>> {
  await requirePlatformAdmin();
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Partenaire introuvable." };
  await connectToDb();
  const { errors, fields } = parsePartnerInput(input);
  if (Object.keys(errors).length) return { success: false, message: "Vérifiez les champs indiqués.", errors };
  const updated = await Partner.findByIdAndUpdate(id, { $set: fields }).select("_id").lean();
  if (!updated) return { success: false, message: "Partenaire introuvable." };
  revalidatePath("/platform/partenaires");
  return { success: true, message: "Partenaire mis à jour.", data: null };
}

export async function updatePartnerStatus(id: string, status: string): Promise<ActionResult<null>> {
  await requirePlatformAdmin();
  if (!Types.ObjectId.isValid(id) || !PARTNER_STATUSES.includes(status as IPartner["status"])) {
    return { success: false, message: "Statut invalide." };
  }
  await connectToDb();
  const updated = await Partner.findByIdAndUpdate(id, { $set: { status } }).select("_id").lean();
  if (!updated) return { success: false, message: "Partenaire introuvable." };
  revalidatePath("/platform/partenaires");
  return { success: true, message: "Statut mis à jour.", data: null };
}

/* ───── Compte de connexion du partenaire et journal d'accès (administrateur ELMES) ───── */

export interface PartnerAdminDetail {
  account: { email: string; matricule: string; status: "ACTIVE" | "DISABLED"; lastLoginAt: string | null } | null;
  shares: { pending: number; accepted: number };
  accessLog: Array<{ id: string; tenantName: string; anneeLabel: string; action: "CONSULTATION" | "EXPORT_PDF"; at: string }>;
}

export interface PartnerCredentials { email: string; matricule: string; temporaryPassword: string }

function generatePassword(): string {
  // Majuscule + minuscule + chiffre garantis, puis 12 caractères aléatoires : conforme aux règles de mot de passe des comptes.
  return `Pa${randomBytes(9).toString("base64url")}7x`;
}

/** Le mot de passe provisoire n'est affiché qu'une fois à l'administrateur ; seul son hash est conservé. */
export async function initializePartnerAccount(partnerId: string, email: string): Promise<ActionResult<PartnerCredentials>> {
  await requirePlatformAdmin();
  if (!Types.ObjectId.isValid(partnerId)) return { success: false, message: "Partenaire introuvable." };
  const cleanEmail = (email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { success: false, message: "Adresse email de connexion invalide.", errors: { email: "Adresse email invalide." } };
  await connectToDb();
  const partner = await Partner.findById(partnerId).select("_id").lean();
  if (!partner) return { success: false, message: "Partenaire introuvable." };
  if (await PartnerAccount.exists({ partnerId })) return { success: false, message: "Ce partenaire a déjà un compte de connexion. Réinitialisez son mot de passe si besoin." };
  if (await PartnerAccount.exists({ email: cleanEmail })) return { success: false, message: "Cette adresse est déjà utilisée par un compte partenaire.", errors: { email: "Adresse déjà utilisée." } };
  const temporaryPassword = generatePassword();
  const matricule = `PAR-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
  await PartnerAccount.create({ partnerId, email: cleanEmail, matricule, secure: await hashPassword(temporaryPassword), status: "ACTIVE" });
  revalidatePath("/platform/partenaires");
  return { success: true, message: "Compte créé. Transmettez ces identifiants au partenaire : le mot de passe ne sera plus affiché.", data: { email: cleanEmail, matricule, temporaryPassword } };
}

export async function resetPartnerAccountPassword(partnerId: string): Promise<ActionResult<PartnerCredentials>> {
  await requirePlatformAdmin();
  if (!Types.ObjectId.isValid(partnerId)) return { success: false, message: "Partenaire introuvable." };
  await connectToDb();
  const temporaryPassword = generatePassword();
  const account = await PartnerAccount.findOneAndUpdate({ partnerId }, { $set: { secure: await hashPassword(temporaryPassword) } }).select("email matricule").lean();
  if (!account) return { success: false, message: "Ce partenaire n'a pas encore de compte de connexion." };
  return { success: true, message: "Mot de passe réinitialisé. Il ne sera plus affiché.", data: { email: account.email, matricule: account.matricule, temporaryPassword } };
}

export async function getPartnerAdminDetail(partnerId: string): Promise<ActionResult<PartnerAdminDetail>> {
  await requirePlatformAdmin();
  if (!Types.ObjectId.isValid(partnerId)) return { success: false, message: "Partenaire introuvable." };
  await connectToDb();
  const now = new Date();
  const [account, pending, accepted, logs] = await Promise.all([
    PartnerAccount.findOne({ partnerId }).select("email matricule status lastLoginAt").lean(),
    FinancingShare.countDocuments({ partnerId, status: "EN_ATTENTE" }),
    FinancingShare.countDocuments({ partnerId, status: "ACCEPTE", expiresAt: { $gt: now } }),
    FinancingAccessLog.find({ partnerId }).sort({ at: -1 }).limit(30).lean(),
  ]);
  const shares = await FinancingShare.find({ _id: { $in: logs.map((l) => l.shareId) } }).select("tenantName").lean();
  const annees = await Annee.find({ _id: { $in: logs.map((l) => l.anneeId) } }).select("debut fin").lean();
  const nameOf = new Map(shares.map((s) => [s._id.toString(), s.tenantName]));
  const labelOf = new Map(annees.map((a) => [a._id.toString(), a.debut.getFullYear() === a.fin.getFullYear() ? `Exercice ${a.debut.getFullYear()}` : `Exercice ${a.debut.getFullYear()}-${a.fin.getFullYear()}`]));
  return {
    success: true,
    message: "ok",
    data: {
      account: account ? { email: account.email, matricule: account.matricule, status: account.status, lastLoginAt: account.lastLoginAt?.toISOString() ?? null } : null,
      shares: { pending, accepted },
      accessLog: logs.map((l) => ({ id: l._id.toString(), tenantName: nameOf.get(l.shareId.toString()) ?? "Commerce", anneeLabel: labelOf.get(l.anneeId.toString()) ?? "Exercice", action: l.action, at: l.at.toISOString() })),
    },
  };
}
