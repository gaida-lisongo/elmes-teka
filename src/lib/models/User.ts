import type { Plan } from "@/lib/payments/plans";
import { TENANT_ACTIVITIES, type TenantActivity } from "@/lib/tenant/activity";
import {
  Schema,
  model,
  models,
  type HydratedDocument,
  type Model,
  type Types,
} from "mongoose";

/* =========================================================
   TYPES ET ENUMS
========================================================= */

export type AccountStatus =
  | "PENDING"
  | "ACTIVE"
  | "SUSPENDED"
  | "INACTIVE";

export type TenantType =
  | "INDIVIDUAL"
  | "COMPANY"
  | "ORGANIZATION";

export interface IUser {
  pseudo: string;
  telephone: string;
  boutique?: Types.ObjectId | null;
  email: string;
  secure?: string;
  matricule: string;
  status: AccountStatus;
  photo?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITenantDescription {
  title: string;
  content: string;
}

export interface ITenantDocument {
  title: string;
  url: string;
}

export interface ITenantMarketing {
  fbp?: string;
  fbc?: string;
  ip?: string;
  userAgent?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  landingUrl?: string;
  updatedAt?: Date;
}

export interface ITenant {
  preferredPlan?: Plan;
  /** Type d'activité choisi à l'onboarding (facultatif, comptes existants non concernés). */
  activity?: TenantActivity;
  /** Fin de la configuration initiale (wizard). Vide tant que le client n'a pas terminé. */
  onboardingCompletedAt?: Date | null;
  storeCreationVersion?: number;
  userId: Types.ObjectId;
  storesId: Types.ObjectId[];
  apiKey: string;
  apiSecret: string;
  slug: string;
  designation: string;
  logo?: string | null;
  description: ITenantDescription[];
  status: AccountStatus;
  type: TenantType;
  documents: ITenantDocument[];
  email: string;
  telephone: string;
  nRef: string;
  /** Exercice actif — détermine le pack et les fonctionnalités accessibles */
  activeAnneeId?: Types.ObjectId | null;
  /** Code de parrainage partagé par ce tenant */
  referralCode?: string | null;
  /** Parrain ayant invité ce tenant */
  referredBy?: Types.ObjectId | null;
  /** Code promo plateforme saisi à l'inscription, appliqué au premier exercice */
  signupPromoCode?: string | null;
  /**
   * Contexte navigateur pour Meta (pixel + Conversions API) : relié à l'achat d'un pack.
   * Masqué par défaut (select: false) : jamais renvoyé aux composants clients.
   */
  marketing?: ITenantMarketing;
  createdAt: Date;
  updatedAt: Date;
}

export interface ISaler {
  userId: Types.ObjectId;
  tenantId: Types.ObjectId;
  storeId?: Types.ObjectId | null;
  status: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<IUser>;
export type TenantDocument = HydratedDocument<ITenant>;
export type SalerDocument = HydratedDocument<ISaler>;

/* =========================================================
   SOUS-SCHÉMAS TENANT
========================================================= */

const TenantDescriptionSchema = new Schema<ITenantDescription>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
  },
  {
    _id: false,
  }
);

const TenantDocumentSchema = new Schema<ITenantDocument>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    url: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    _id: false,
  }
);

/* =========================================================
   USER
========================================================= */

const UserSchema = new Schema<IUser>(
  {
    pseudo: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    telephone: {
      type: String,
      required: true,
      trim: true,
    },

    boutique: {
      type: Schema.Types.ObjectId,
      ref: "Store",
      default: null,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    /*
     * Contient uniquement le hash du mot de passe :
     * scrypt$sel$hash
     */
    secure: {
      type: String,
      required: true,
      select: false,
    },

    matricule: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },

    status: {
      type: String,
      enum: ["PENDING", "ACTIVE", "SUSPENDED", "INACTIVE"],
      default: "ACTIVE",
      index: true,
    },

    photo: {
      type: String,
      default: null,
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

/*
 * L'index unique normalisé évite deux utilisateurs
 * ayant la même adresse e-mail.
 */
UserSchema.index(
  { email: 1 },
  {
    unique: true,
    collation: {
      locale: "en",
      strength: 2,
    },
  }
);

UserSchema.index({ telephone: 1 }, { unique: true });

/*
 * Empêche le hash du mot de passe d'être envoyé
 * accidentellement lors d'une sérialisation.
 */
UserSchema.set("toJSON", {
  transform(_document, returnedObject) {
    delete returnedObject.secure;
    return returnedObject;
  },
});

UserSchema.set("toObject", {
  transform(_document, returnedObject) {
    delete returnedObject.secure;
    return returnedObject;
  },
});

/* =========================================================
   TENANT
========================================================= */

const TenantSchema = new Schema<ITenant>(
  {
    preferredPlan: { type: String, enum: ["STARTER", "BUSINESS", "PREMIUM"], default: "STARTER" },
    activity: { type: String, enum: TENANT_ACTIVITIES, default: undefined },
    onboardingCompletedAt: { type: Date, default: null },
    storeCreationVersion: { type: Number, default: 0 },
    referralCode: { type: String, trim: true, uppercase: true, default: undefined, unique: true, sparse: true },
    referredBy: { type: Schema.Types.ObjectId, ref: "Tenant", default: null, index: true },
    activeAnneeId: { type: Schema.Types.ObjectId, ref: "Annee", default: null },
    signupPromoCode: { type: String, trim: true, uppercase: true, default: null },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    storesId: [
      {
        type: Schema.Types.ObjectId,
        ref: "Store",
      },
    ],

    apiKey: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },

    apiSecret: {
      type: String,
      required: true,
      select: false,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    designation: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 200,
    },

    logo: {
      type: String,
      default: null,
      trim: true,
    },

    description: {
      type: [TenantDescriptionSchema],
      default: [],
    },

    status: {
      type: String,
      enum: ["PENDING", "ACTIVE", "SUSPENDED", "INACTIVE"],
      default: "ACTIVE",
      index: true,
    },

    type: {
      type: String,
      enum: ["INDIVIDUAL", "COMPANY", "ORGANIZATION"],
      default: "COMPANY",
    },

    documents: {
      type: [TenantDocumentSchema],
      default: [],
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    telephone: {
      type: String,
      required: true,
      trim: true,
    },

    nRef: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },

    marketing: {
      type: {
        _id: false,
        fbp: String,
        fbc: String,
        ip: String,
        userAgent: String,
        utmSource: String,
        utmMedium: String,
        utmCampaign: String,
        utmContent: String,
        landingUrl: String,
        updatedAt: Date,
      },
      default: undefined,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

/* =========================================================
   SALER
========================================================= */

const SalerSchema = new Schema<ISaler>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    tenantId: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: true,
      index: true,
    },

    storeId: {
      type: Schema.Types.ObjectId,
      ref: "Store",
      default: null,
      index: true,
    },

    status: {
      type: String,
      enum: ["PENDING", "ACTIVE", "SUSPENDED", "INACTIVE"],
      default: "ACTIVE",
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

/*
 * Index pour la recherche multi-tenant
 */
SalerSchema.index({ tenantId: 1, status: 1 });
SalerSchema.index({ tenantId: 1, storeId: 1 });
SalerSchema.index({ tenantId: 1, userId: 1 }, { unique: true });

/*
 * Recherche rapide de tous les vendeurs actifs d'une boutique.
 */
SalerSchema.index({
  storeId: 1,
  status: 1,
});

/* =========================================================
   EXPORT DES MODÈLES
========================================================= */

export const User =
  (models.User as Model<IUser>) ||
  model<IUser>("User", UserSchema);

export const Tenant =
  (models.Tenant as Model<ITenant>) ||
  model<ITenant>("Tenant", TenantSchema);

export const Saler =
  (models.Saler as Model<ISaler>) ||
  model<ISaler>("Saler", SalerSchema);
