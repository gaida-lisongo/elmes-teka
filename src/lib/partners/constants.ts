import type { Types } from "mongoose";

/* Types et constantes partagés serveur / client du module Partenaires (aucun secret, aucun import mongoose runtime ici : ce fichier est importé par des composants client). */

export interface IPartner {
  institutionName: string;
  type: "IMF" | "BANQUE" | "COOPEC" | "ASSOCIATION";
  bccAgrement: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  status: "EN_ATTENTE" | "ACTIF" | "SUSPENDU";
  notes: string;
  /** Profil public de l'institution (vitrine côté tenant). */
  website?: string;
  headOffice?: string;
  mission?: string;
  targetClients?: string;
  products?: string;
  sources?: string[];
  /** Vide = visible de tous. Sinon, partenaire de démonstration réservé à ces tenants. */
  visibleToTenantIds?: unknown[];
  createdAt: Date;
  updatedAt: Date;
}

export type PartnerDocument = IPartner & { _id: Types.ObjectId };

export const PARTNER_TYPES = ["IMF", "BANQUE", "COOPEC", "ASSOCIATION"] as const;
export const PARTNER_STATUSES = ["EN_ATTENTE", "ACTIF", "SUSPENDU"] as const;

export const PARTNER_TYPE_LABELS: Record<IPartner["type"], string> = {
  IMF: "Institution de microfinance",
  BANQUE: "Banque",
  COOPEC: "Coopérative d'épargne et de crédit",
  ASSOCIATION: "Association",
};

export const PARTNER_STATUS_LABELS: Record<IPartner["status"], string> = {
  EN_ATTENTE: "En attente",
  ACTIF: "Actif",
  SUSPENDU: "Suspendu",
};
