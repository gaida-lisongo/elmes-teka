"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { requirePlatformAdmin } from "@/lib/auth/platform-admin";
import Partner from "@/lib/models/Partner";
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
