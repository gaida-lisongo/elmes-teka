import { Types } from "mongoose";
import connectToDb from "@/lib/utils/db";
import { requirePaidSubscription } from "@/lib/payments/subscription-access";
import { requireSubscriptionFeature } from "@/lib/payments/entitlements";
import Household from "@/lib/models/Household";
import { buildCreditDossier, type AnalysisCurrency, type CreditDossier } from "./analysis";
import { loadCreditInput } from "./load";
import { EMPTY_HOUSEHOLD, toDeclaredGuarantees, toHouseholdInput, type HouseholdData, HOUSEHOLD_CHARGE_KEYS } from "./household";

/** Taux de change par défaut (CDF pour 1 USD), modifiable à l'écran. */
export const DEFAULT_USD_CDF_RATE = 2900;

/** Taux saisi (URL ou formulaire) : valeur par défaut si absente ou hors d'une plage plausible. */
export function parseRate(value: unknown): number {
  const n = typeof value === "string" ? Number(value.replace(/\s/g, "").replace(",", ".")) : typeof value === "number" ? value : NaN;
  return Number.isFinite(n) && n >= 100 && n <= 100000 ? n : DEFAULT_USD_CDF_RATE;
}

/** Le tenant est lu depuis la session par l'appelant : jamais depuis le client. */
export async function getHouseholdOf(tenantId: string): Promise<HouseholdData | null> {
  await connectToDb();
  const doc = await Household.findOne({ tenantId: new Types.ObjectId(tenantId) }).lean();
  if (!doc) return null;
  const charges: HouseholdData["charges"] = {};
  for (const k of HOUSEHOLD_CHARGE_KEYS) if (doc.charges?.[k]) charges[k] = doc.charges[k];
  const g = doc.declaredGuarantees ?? {};
  return {
    currency: doc.currency,
    charges,
    otherIncomes: (doc.otherIncomes ?? []).map((o) => ({ label: o.label, amount: o.amount, frequency: o.frequency })),
    dependants: doc.dependants ?? 0,
    declaredGuarantees: {
      savings: g.savings || undefined, householdGoods: g.householdGoods || undefined, realEstate: g.realEstate || undefined,
      coDebtor: g.coDebtor || undefined, rentalDeposit: g.rentalDeposit || undefined, coDebtorLabel: g.coDebtorLabel || undefined,
    },
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/** Financement réservé aux packs Business et Premium (même contrôle que l'export PDF). */
export async function requireFinancingAccess(tenantId: string): Promise<void> {
  await requirePaidSubscription(tenantId);
  await requireSubscriptionFeature(tenantId, "advancedReports");
}

/** Dossier de crédit du tenant : données réelles + ménage et garanties enregistrés. */
export async function buildTenantDossier(
  tenantId: string,
  opts: { currency: AnalysisCurrency; usdCdfRate: number },
): Promise<{ dossier: CreditDossier; household: HouseholdData }> {
  await requireFinancingAccess(tenantId);
  const stored = await getHouseholdOf(tenantId);
  const household = stored ?? EMPTY_HOUSEHOLD(opts.currency);
  const input = await loadCreditInput(tenantId, {
    usdCdfRate: opts.usdCdfRate,
    currency: opts.currency,
    household: toHouseholdInput(stored, opts.currency, opts.usdCdfRate),
    declaredGuarantees: toDeclaredGuarantees(stored, opts.currency, opts.usdCdfRate),
  });
  return { dossier: buildCreditDossier(input), household };
}
