import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import connectToDb from "@/lib/utils/db";
import { resolveExercice } from "@/lib/utils/exercice-param";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { getExerciseSummary, type ExerciseSummary } from "@/lib/bilan/summary";
import { getClosureData } from "@/actions/comptabilite.actions";
import ClotureClient, { type ClotureStats } from "./ClotureClient";

export const metadata: Metadata = { title: "Clôture | ELMES-TEKA" };

/** Jours restants avant une date (négatif si elle est passée). */
function daysUntil(date: Date): number {
  return Math.ceil((date.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
}

export default async function CloturePage({ searchParams }: { searchParams: Promise<{ exercice?: string | string[] }> }) {
  await redirectIfNoSubscription();
  let tenantId: string;
  try {
    tenantId = (await requireTenantSession()).tenantId;
  } catch {
    redirect("/");
  }

  const { exercice } = await searchParams;
  await connectToDb();

  // Exercice choisi (?exercice=slug, sélecteur de la barre haute) ou, à défaut, exercice actif.
  const annee = await resolveExercice(tenantId!, exercice);

  let stats: ClotureStats | null = null;
  let summary: ExerciseSummary | null = null;
  if (annee) {
    const { match } = await getCurrencyScope();
    const [result, sum] = await Promise.all([
      // Chiffres de clôture : ceux de l'action existante, sans retouche.
      getClosureData(annee._id.toString()).catch(() => null),
      getExerciseSummary(tenantId!, annee, match).catch(() => null),
    ]);
    summary = sum;
    if (result?.success) {
      const d = result.data;
      stats = {
        commandesEnAttente: d.commandesEnAttente,
        depensesNonValidees: d.depensesNonValidees,
        creancesEnCours: d.creancesEnCours,
        dettesEnCours: d.dettesEnCours,
        creancesParDevise: d.creancesParDevise,
        dettesParDevise: d.dettesParDevise,
      };
    }
  }

  return (
    <ClotureClient
      annee={
        annee
          ? {
              id: annee._id.toString(),
              slug: annee.slug,
              debut: annee.debut.toISOString(),
              fin: annee.fin.toISOString(),
              status: annee.status,
              daysLeft: daysUntil(annee.fin),
            }
          : null
      }
      stats={stats}
      summary={summary}
    />
  );
}
