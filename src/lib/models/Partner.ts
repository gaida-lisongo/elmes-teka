import { Schema, model, models, type Model } from "mongoose";
import { PARTNER_TYPES, PARTNER_STATUSES, type IPartner } from "@/lib/partners/constants";

/**
 * Institution financière (IMF, banque, association) que l'administrateur ELMES
 * initialise côté back-office avant qu'elle puisse, avec le consentement d'un tenant,
 * consulter son dossier de financement. Son compte de connexion est dans PartnerAccount.
 *
 * Les types et constantes partagés avec des composants client vivent dans
 * `@/lib/partners/constants` (ce fichier-ci importe `mongoose`, jamais sûr côté client).
 */
export type { IPartner, PartnerDocument } from "@/lib/partners/constants";

const PartnerSchema = new Schema<IPartner>(
  {
    institutionName: { type: String, required: true, trim: true, maxlength: 150 },
    type: { type: String, enum: PARTNER_TYPES, required: true },
    bccAgrement: { type: String, trim: true, maxlength: 150, default: "à vérifier" },
    contactName: { type: String, trim: true, maxlength: 120, default: "" },
    contactEmail: { type: String, trim: true, lowercase: true, maxlength: 180, default: "" },
    contactPhone: { type: String, trim: true, maxlength: 30, default: "" },
    status: { type: String, enum: PARTNER_STATUSES, default: "EN_ATTENTE" },
    notes: { type: String, trim: true, maxlength: 2000, default: "" },
    website: { type: String, trim: true, maxlength: 200, default: "" },
    headOffice: { type: String, trim: true, maxlength: 250, default: "" },
    mission: { type: String, trim: true, maxlength: 1500, default: "" },
    targetClients: { type: String, trim: true, maxlength: 1000, default: "" },
    products: { type: String, trim: true, maxlength: 2000, default: "" },
    sources: { type: [String], default: [] },
    // Vide = visible de tous les tenants. Sinon, partenaire de démonstration réservé à ces tenants.
    visibleToTenantIds: { type: [Schema.Types.ObjectId], ref: "Tenant", default: [] },
  },
  { timestamps: true, versionKey: false }
);

PartnerSchema.index({ status: 1, createdAt: -1 });

const Partner = (models.Partner as Model<IPartner>) || model<IPartner>("Partner", PartnerSchema);
export default Partner;
