import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import connectToDb from "@/lib/utils/db";
import { resolveExercice } from "@/lib/utils/exercice-param";
import ClotureClient from "./ClotureClient";

import { getClosureData } from "@/actions/comptabilite.actions";

export default async function CloturePage({
  searchParams,
}: {
  searchParams: Promise<{ exercice?: string | string[] }>;
}) {
  await redirectIfNoSubscription();
  let tenantId: string;
  try {
    const session = await requireTenantSession();
    tenantId = session.tenantId;
  } catch {
    redirect("/");
  }

  const { exercice } = await searchParams;

  await connectToDb();

  // Exercice choisi (?exercice=slug) ou, à défaut, exercice actif
  const anneeActive = await resolveExercice(tenantId!, exercice);

  let stats = null;
  try {
    if (anneeActive) {
      const result = await getClosureData(anneeActive._id.toString());
      if (result.success && result.data) {
        const d = result.data;
        stats = {
          nbCommandesPending: d.commandesEnAttente,
          nbCreancesEnCours: d.creancesEnCours,
          nbDettesEnCours: d.dettesEnCours,
          creancesParDevise: d.creancesParDevise,
          dettesParDevise: d.dettesParDevise,
          stocksValides: 0,
        };
      }
    }
  } catch {
    /* sera résolu après merge Agent 2 si le modèle n'est pas encore chargé */
  }

  return (
    <ClotureClient
      anneeActive={
        anneeActive
          ? {
              id: anneeActive._id.toString(),
              slug: anneeActive.slug,
              debut: anneeActive.debut.toISOString(),
              fin: anneeActive.fin.toISOString(),
              status: anneeActive.status,
            }
          : null
      }
      stats={stats}
    />
  );
}
