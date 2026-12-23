"use server";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import { requirePaidSubscription } from "@/lib/payments/subscription-access";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import connectToDb from "@/lib/utils/db";
import { Tenant } from "@/lib/models/User";
import { loadStatements } from "@/lib/financial-statements/load";
import { parsePeriodChoice, statementPeriod, type PeriodChoice } from "@/lib/financial-statements/period";
import { buildStatementsDocument, statementDate } from "@/lib/financial-statements/pdf";
import { renderPdf } from "@/lib/financial-statements/render";

export type StatementsResponse =
  | { success: true; data: { buffer: number[]; filename: string } }
  | { success: false; message: string };

/**
 * PDF des états financiers des X derniers mois. Disponible dès le pack Starter (aucune
 * fonction d'offre exigée), réservé au patron, sur les seules données de son compte.
 */
export async function exportFinancialStatements(periodChoice: PeriodChoice): Promise<StatementsResponse> {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);

    const choice = parsePeriodChoice(periodChoice);
    if (choice === null) return { success: false, message: "Période invalide." };

    await connectToDb();
    const now = new Date();
    const period = statementPeriod(choice, now);
    const scope = await getCurrencyScope();
    const [tenant, { statements, situation }] = await Promise.all([
      Tenant.findById(tenantId).select("designation").lean(),
      loadStatements(tenantId, period, scope),
    ]);

    const buffer = await renderPdf(buildStatementsDocument({
      business: tenant?.designation ?? "ELMES-TEKA",
      period,
      editedAt: now,
      currencies: scope.currencies,
      statements,
      situation,
    }));
    const stamp = (d: Date) => statementDate(d).split("/").reverse().join("-");

    return {
      success: true,
      data: { buffer: Array.from(buffer), filename: `etats-financiers-${stamp(period.start)}-au-${stamp(period.end)}.pdf` },
    };
  } catch (error: unknown) {
    console.error("exportFinancialStatements", error);
    return { success: false, message: "Les états financiers n'ont pas pu être générés. Réessayez dans un instant." };
  }
}
