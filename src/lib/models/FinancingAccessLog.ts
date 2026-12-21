import { Schema, model, models, type Model, type Types } from "mongoose";

/** Journal d'accès : qui (partenaire) a consulté quel dossier (tenant, exercice), et quand. Visible du tenant et de l'admin. */
export interface IFinancingAccessLog {
  tenantId: Types.ObjectId;
  partnerId: Types.ObjectId;
  shareId: Types.ObjectId;
  anneeId: Types.ObjectId;
  accountId: Types.ObjectId;
  action: "CONSULTATION" | "EXPORT_PDF";
  partnerName: string;
  at: Date;
}

const FinancingAccessLogSchema = new Schema<IFinancingAccessLog>(
  {
    tenantId: { type: Schema.Types.ObjectId, required: true },
    partnerId: { type: Schema.Types.ObjectId, required: true },
    shareId: { type: Schema.Types.ObjectId, required: true },
    anneeId: { type: Schema.Types.ObjectId, required: true },
    accountId: { type: Schema.Types.ObjectId, required: true },
    action: { type: String, enum: ["CONSULTATION", "EXPORT_PDF"], default: "CONSULTATION" },
    partnerName: { type: String, trim: true, maxlength: 150, default: "" },
    at: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

FinancingAccessLogSchema.index({ tenantId: 1, at: -1 });
FinancingAccessLogSchema.index({ partnerId: 1, at: -1 });

const FinancingAccessLog =
  (models.FinancingAccessLog as Model<IFinancingAccessLog>) ||
  model<IFinancingAccessLog>("FinancingAccessLog", FinancingAccessLogSchema);
export default FinancingAccessLog;
