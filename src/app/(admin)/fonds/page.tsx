import type { Metadata } from "next";
import type { ComponentProps } from "react";
import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";
import { Types } from "mongoose";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import connectToDb from "@/lib/utils/db";
import Store from "@/lib/models/Store";
import FondsClient from "./FondsClient";
import { exerciceMonths, monthlyByCurrency, type ChartData } from "@/lib/argent/aggregate";
import { resolveExercice } from "@/lib/utils/exercice-param";

import { getFonds } from "@/actions/fonds.actions";

export const metadata: Metadata = { title: "Fonds propres | ELMES-TEKA" };

export default async function FondsPage({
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

  const [anneeActive, storeActive] = await Promise.all([
    resolveExercice(tenantId!, exercice),

    Store.findOne({
      tenantId: new Types.ObjectId(tenantId!),
      status: "ACTIVE",
    })
      .select("_id")
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  const anneeId = anneeActive?._id.toString() ?? "";
  const shopId = storeActive?._id.toString() ?? "";

  let initialData: ComponentProps<typeof FondsClient>["initialData"] = null;
  let chart: ChartData | null = null;
  try {
    if (anneeActive) {
      const result = await getFonds(anneeId);
      if (result.success && Array.isArray(result.data)) {
        initialData = result.data.map((item) => ({
          _id: item.id,
          shopId: item.shopId ?? shopId,
          anneeId: item.anneeId ?? anneeId,
          libelle: item.libelle ?? "",
          montant: item.montant ?? 0,
          currency: item.currency ?? "CDF",
          type: item.type ?? "APPORT",
          reference: item.reference ?? "",
          dateOperation: item.dateOperation ?? new Date().toISOString(),
          status: item.status ?? "VALIDE",
          description: item.description,
          createdAt: item.createdAt ?? new Date().toISOString(),
        }));
        /* Graphique : apports et retraits VALIDÉS, par mois de l'exercice et par devise. */
        const valid = initialData.filter((i) => i.status === "VALIDE");
        chart = monthlyByCurrency(exerciceMonths(anneeActive.debut, anneeActive.fin), [
          { id: "APPORT", label: "Apports", lines: valid.filter((i) => i.type === "APPORT").map((i) => ({ date: i.dateOperation, amount: i.montant, currency: i.currency })) },
          { id: "RETRAIT", label: "Retraits", lines: valid.filter((i) => i.type === "RETRAIT").map((i) => ({ date: i.dateOperation, amount: i.montant, currency: i.currency })) },
        ]);
      }
    }
  } catch {
    /* sera résolu après merge Agent 2 si le modèle n'est pas encore chargé */
  }

  return (
    <FondsClient
      shopId={shopId}
      anneeId={anneeId}
      slug={anneeActive?.slug ?? null}
      exerciceLabel={
        anneeActive
          ? `${anneeActive.debut.getFullYear()} – ${anneeActive.fin.getFullYear()}`
          : null
      }
      initialData={initialData}
      chart={chart}
    />
  );
}
