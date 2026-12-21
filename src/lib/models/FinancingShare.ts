import { Schema, model, models, type Model, type Types } from "mongoose";
import { CONSENT_VERSION, SHARE_SCOPES, SHARE_STATUSES, type ShareScope, type ShareStatus } from "@/lib/partners/sharing";

/**
 * Demande de partage du dossier de financement d'un tenant avec un partenaire, et consentement.
 * Le consentement est horodaté (`requestedAt`, version du texte), limité à une durée, à des
 * exercices et à des portées précises, et révocable à tout moment. La fin de validité
 * (`expiresAt`) est fixée à l'acceptation : « expirée » se déduit de cette date.
 */
export interface IFinancingShare {
  tenantId: Types.ObjectId;
  partnerId: Types.ObjectId;
  anneeIds: Types.ObjectId[];
  scopes: ShareScope[];
  durationMonths: number;
  status: ShareStatus;
  message: string;
  /** Instantané du nom du commerce au moment de la demande (affiché au partenaire). */
  tenantName: string;
  consent: { acceptedAt: Date; version: string; scopes: ShareScope[] };
  requestedAt: Date;
  respondedAt?: Date | null;
  responseNote?: string;
  expiresAt?: Date | null;
  revokedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const FinancingShareSchema = new Schema<IFinancingShare>(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true },
    partnerId: { type: Schema.Types.ObjectId, ref: "Partner", required: true },
    anneeIds: { type: [Schema.Types.ObjectId], ref: "Annee", required: true },
    scopes: { type: [String], enum: SHARE_SCOPES, required: true },
    durationMonths: { type: Number, required: true, min: 1, max: 24 },
    status: { type: String, enum: SHARE_STATUSES, default: "EN_ATTENTE" },
    message: { type: String, trim: true, maxlength: 600, default: "" },
    tenantName: { type: String, trim: true, maxlength: 150, default: "" },
    consent: {
      acceptedAt: { type: Date, required: true },
      version: { type: String, default: CONSENT_VERSION },
      scopes: { type: [String], enum: SHARE_SCOPES, default: [] },
    },
    requestedAt: { type: Date, default: Date.now },
    respondedAt: { type: Date, default: null },
    responseNote: { type: String, trim: true, maxlength: 600, default: "" },
    expiresAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

FinancingShareSchema.index({ tenantId: 1, requestedAt: -1 });
FinancingShareSchema.index({ partnerId: 1, status: 1, requestedAt: -1 });

const FinancingShare =
  (models.FinancingShare as Model<IFinancingShare>) || model<IFinancingShare>("FinancingShare", FinancingShareSchema);
export default FinancingShare;
