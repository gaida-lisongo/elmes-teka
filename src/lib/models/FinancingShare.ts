import { Schema, deleteModel, model, models, type Model, type Types } from "mongoose";
import { MEETING_MODES, MISSION_STAGES, type Approval, type MissionStage, type RendezVous } from "@/lib/partners/missions";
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
  /* Suivi côté partenaire. Absent des demandes antérieures : l'étape se déduit alors du statut. */
  stage?: MissionStage | null;
  rendezVous?: RendezVous | null;
  approval?: (Approval & { validatedAt: Date }) | null;
  agentId?: Types.ObjectId | null;
  history?: { at: Date; by: string; label: string; note?: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const RendezVousSchema = new Schema(
  {
    at: { type: Date, required: true },
    mode: { type: String, enum: MEETING_MODES, required: true },
    place: { type: String, trim: true, maxlength: 200, default: "" },
    note: { type: String, trim: true, maxlength: 600, default: "" },
  },
  { _id: false }
);

const ApprovalSchema = new Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ["USD", "CDF"], required: true },
    durationMonths: { type: Number, required: true, min: 1, max: 120 },
    note: { type: String, trim: true, maxlength: 600, default: "" },
    validatedAt: { type: Date, required: true },
  },
  { _id: false }
);

const HistorySchema = new Schema(
  { at: { type: Date, required: true }, by: { type: String, default: "" }, label: { type: String, maxlength: 400, required: true }, note: { type: String, trim: true, maxlength: 600 } },
  { _id: false }
);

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
    stage: { type: String, enum: [...MISSION_STAGES, null], default: null },
    rendezVous: { type: RendezVousSchema, default: null },
    approval: { type: ApprovalSchema, default: null },
    agentId: { type: Schema.Types.ObjectId, ref: "PartnerAgent", default: null },
    history: { type: [HistorySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

FinancingShareSchema.index({ tenantId: 1, requestedAt: -1 });
FinancingShareSchema.index({ partnerId: 1, status: 1, requestedAt: -1 });

// Rechargement à chaud : un modèle compilé avant ces champs les ignorerait à l'écriture.
const compiled = models.FinancingShare?.schema;
if (compiled && (!compiled.path("stage") || !(compiled.path("history") as unknown as { schema?: Schema }).schema?.path("note"))) deleteModel("FinancingShare");

const FinancingShare =
  (models.FinancingShare as Model<IFinancingShare>) || model<IFinancingShare>("FinancingShare", FinancingShareSchema);
export default FinancingShare;
