import { Schema, model, models, type Model, type Types } from "mongoose";

/**
 * Compte de connexion d'un partenaire (IF/IMF). Modèle dédié : il ne passe ni par `User`
 * ni par `Tenant`, donc aucun lien avec l'isolation par tenant. Authentification : e-mail ou
 * matricule + mot de passe (scrypt, `@/lib/auth/password`), session dans un cookie à part.
 */
export interface IPartnerAccount {
  partnerId: Types.ObjectId;
  email: string;
  matricule: string;
  secure?: string;
  status: "ACTIVE" | "DISABLED";
  lastLoginAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const PartnerAccountSchema = new Schema<IPartnerAccount>(
  {
    partnerId: { type: Schema.Types.ObjectId, ref: "Partner", required: true, index: true },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 180, unique: true },
    matricule: { type: String, required: true, trim: true, uppercase: true, maxlength: 40, unique: true },
    secure: { type: String, select: false },
    status: { type: String, enum: ["ACTIVE", "DISABLED"], default: "ACTIVE" },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

const PartnerAccount =
  (models.PartnerAccount as Model<IPartnerAccount>) || model<IPartnerAccount>("PartnerAccount", PartnerAccountSchema);
export default PartnerAccount;
