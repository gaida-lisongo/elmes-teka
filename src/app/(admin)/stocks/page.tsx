import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import { getTenantExerciseStock, listTenantExercises } from "@/lib/stocks/data";
import StocksOverviewClient from "./StocksOverviewClient";

export const metadata = {
  title: "Stocks | ELMES-TEKA",
  description: "Quantités en stock par point de vente",
};

export default async function StocksOverviewPage() {
  await redirectIfNoSubscription();
  let tenantId: string;
  try {
    // Le tenantId vient toujours de la session, jamais du client.
    tenantId = (await requireTenantSession()).tenantId;
  } catch {
    redirect("/");
  }

  // Exercice actif : toutes les boutiques actives du tenant, prix bruts (filtrés par devise côté client).
  const [stock, exercises] = await Promise.all([getTenantExerciseStock(tenantId), listTenantExercises(tenantId)]);

  return (
    <StocksOverviewClient
      annee={stock?.annee ?? null}
      exercises={exercises}
      lines={stock?.lines ?? []}
      pendingRequests={stock?.counts.PENDING ?? 0}
    />
  );
}
