"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import connectToDb from "@/lib/utils/db";
import Household from "@/lib/models/Household";
import type { ActionResult } from "@/lib/utils/action-result";
import { getHouseholdOf, requireFinancingAccess } from "@/lib/credit/dossier";
import {
  HOUSEHOLD_CHARGE_KEYS,
  type HouseholdData,
  type HouseholdOtherIncome,
  type IncomeFrequency,
} from "@/lib/credit/household";

/** Lit le ménage du tenant connecté (null tant qu'il n'a rien enregistré). */
export async function getHousehold(): Promise<HouseholdData | null> {
  const { tenantId } = await requireTenantSession();
  await requireFinancingAccess(tenantId);
  return getHouseholdOf(tenantId);
}

const FREQUENCIES: IncomeFrequency[] = ["MONTHLY", "WEEKLY", "YEARLY"];
const money = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0);

/** Enregistre le ménage (upsert). Les blocs absents de `input` restent inchangés. */
export async function saveHousehold(input: {
  currency?: string;
  charges?: Partial<Record<string, number>>;
  otherIncomes?: Array<{ label: string; amount: number; frequency: string }>;
  dependants?: number;
  declaredGuarantees?: { savings?: number; householdGoods?: number; realEstate?: number; coDebtor?: number; rentalDeposit?: number; coDebtorLabel?: string };
}): Promise<ActionResult<null>> {
  try {
    const { tenantId } = await requireTenantSession();
    await requireFinancingAccess(tenantId);
    await connectToDb();

    const set: Record<string, unknown> = {};
    if (input.currency !== undefined) {
      if (input.currency !== "USD" && input.currency !== "CDF") return { success: false, message: "Devise invalide." };
      set.currency = input.currency;
    }
    if (input.charges) for (const k of HOUSEHOLD_CHARGE_KEYS) if (k in input.charges) set[`charges.${k}`] = money(input.charges[k]);
    if (input.otherIncomes) {
      const incomes: HouseholdOtherIncome[] = [];
      for (const o of input.otherIncomes.slice(0, 20)) {
        if (!FREQUENCIES.includes(o.frequency as IncomeFrequency)) return { success: false, message: "Fréquence de revenu invalide." };
        if (money(o.amount) <= 0) continue;
        incomes.push({ label: String(o.label ?? "").trim().slice(0, 120), amount: money(o.amount), frequency: o.frequency as IncomeFrequency });
      }
      set.otherIncomes = incomes;
    }
    if (input.dependants !== undefined) set.dependants = Math.min(50, Math.max(0, Math.floor(Number(input.dependants) || 0)));
    if (input.declaredGuarantees) {
      const g = input.declaredGuarantees;
      for (const k of ["savings", "householdGoods", "realEstate", "coDebtor", "rentalDeposit"] as const) {
        if (k in g) set[`declaredGuarantees.${k}`] = money(g[k]);
      }
      if ("coDebtorLabel" in g) set["declaredGuarantees.coDebtorLabel"] = String(g.coDebtorLabel ?? "").trim().slice(0, 120);
    }

    await Household.updateOne({ tenantId: new Types.ObjectId(tenantId) }, { $set: set }, { upsert: true });
    revalidatePath("/financement");
    return { success: true, message: "Enregistré.", data: null };
  } catch (error: unknown) {
    return { success: false, message: error instanceof Error && (error.message.startsWith("Cette") || error.message.startsWith("Choisissez")) ? error.message : "Impossible d'enregistrer pour le moment." };
  }
}
