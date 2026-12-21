import { Schema, model, models, type Model, type Types } from "mongoose";
import { HOUSEHOLD_CHARGE_KEYS, type HouseholdOtherIncome } from "@/lib/credit/household";

/**
 * Ménage du patron : un seul document par tenant (upsert). Ces données ne quittent jamais le
 * tenant sans son consentement : elles nourrissent uniquement son dossier de financement.
 */
export interface IHousehold {
  tenantId: Types.ObjectId;
  currency: "USD" | "CDF";
  charges: Record<string, number>;
  otherIncomes: HouseholdOtherIncome[];
  dependants: number;
  declaredGuarantees: {
    savings?: number; householdGoods?: number; realEstate?: number; coDebtor?: number; rentalDeposit?: number; coDebtorLabel?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const amount = { type: Number, min: 0, default: 0 };

const HouseholdSchema = new Schema<IHousehold>(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, unique: true },
    currency: { type: String, enum: ["USD", "CDF"], default: "USD" },
    charges: Object.fromEntries(HOUSEHOLD_CHARGE_KEYS.map((k) => [k, amount])),
    otherIncomes: {
      type: [
        new Schema(
          {
            label: { type: String, trim: true, maxlength: 120, default: "" },
            amount: { type: Number, min: 0, required: true },
            frequency: { type: String, enum: ["MONTHLY", "WEEKLY", "YEARLY"], default: "MONTHLY" },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    dependants: { type: Number, min: 0, max: 50, default: 0 },
    declaredGuarantees: {
      savings: amount,
      householdGoods: amount,
      realEstate: amount,
      coDebtor: amount,
      rentalDeposit: amount,
      coDebtorLabel: { type: String, trim: true, maxlength: 120, default: "" },
    },
  },
  { timestamps: true, versionKey: false },
);

const Household = (models.Household as Model<IHousehold>) || model<IHousehold>("Household", HouseholdSchema);
export default Household;
