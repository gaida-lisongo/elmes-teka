import { Schema, model, models, type Model, type Types } from "mongoose";

/** Agent superviseur d'un partenaire : une fiche de contact, jamais un compte de connexion. */
export interface IPartnerAgent {
  partnerId: Types.ObjectId;
  fullName: string;
  phone: string;
  email: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PartnerAgentSchema = new Schema<IPartnerAgent>(
  {
    partnerId: { type: Schema.Types.ObjectId, ref: "Partner", required: true },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, trim: true, maxlength: 30, default: "" },
    email: { type: String, trim: true, lowercase: true, maxlength: 160, default: "" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

PartnerAgentSchema.index({ partnerId: 1, fullName: 1 });

const PartnerAgent = (models.PartnerAgent as Model<IPartnerAgent>) || model<IPartnerAgent>("PartnerAgent", PartnerAgentSchema);
export default PartnerAgent;
