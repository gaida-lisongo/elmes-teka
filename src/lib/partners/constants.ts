import type { Types } from "mongoose";

/* Types et constantes partagés serveur / client du module Partenaires (aucun secret, aucun import mongoose runtime ici : ce fichier est importé par des composants client). */

export interface IPartner {
  institutionName: string;
  type: "IMF" | "BANQUE" | "ASSOCIATION";
  bccAgrement: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  status: "EN_ATTENTE" | "ACTIF" | "SUSPENDU";
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

export type PartnerDocument = IPartner & { _id: Types.ObjectId };

export const PARTNER_TYPES = ["IMF", "BANQUE", "ASSOCIATION"] as const;
export const PARTNER_STATUSES = ["EN_ATTENTE", "ACTIF", "SUSPENDU"] as const;

export const PARTNER_TYPE_LABELS: Record<IPartner["type"], string> = {
  IMF: "Institution de microfinance",
  BANQUE: "Banque",
  ASSOCIATION: "Association",
};

export const PARTNER_STATUS_LABELS: Record<IPartner["status"], string> = {
  EN_ATTENTE: "En attente",
  ACTIF: "Actif",
  SUSPENDU: "Suspendu",
};
