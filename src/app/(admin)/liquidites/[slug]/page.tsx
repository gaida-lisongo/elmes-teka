import type { Metadata } from "next";
import type { ComponentProps } from "react";
import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";
import { Types } from "mongoose";

import { getAdminShellAccount } from "@/lib/auth/admin-shell";
import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";
import Store from "@/lib/models/Store";
import LiquiditesClient from "./LiquiditesClient";
import { exerciceMonths, monthlyByCurrency } from "@/lib/argent/aggregate";

import { getLiquidites } from "@/actions/liquidites.actions";

export const metadata: Metadata = { title: "Liquidités | ELMES-TEKA" };

export default async function LiquiditesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await redirectIfNoSubscription();
  const shell = await getAdminShellAccount();
  if (!shell) redirect("/signin");

  const { slug } = await params;
  const tenantId = shell.account.tenantId!;

  await connectToDb();

  const annee = await Annee.findOne({
    tenantId: new Types.ObjectId(tenantId),
    slug,
  })
    .select("_id slug debut fin")
    .lean();

  if (!annee) redirect("/");

  const anneeId = annee._id.toString();

  let shopId: string;
  let storeDesignation: string | undefined;

  if (shell.account.type === "SALER" && shell.account.storeId) {
    shopId = shell.account.storeId;
    storeDesignation = shell.account.storeDesignation ?? undefined;
  } else {
    const store = await Store.findOne({
      tenantId: new Types.ObjectId(tenantId),
      status: "ACTIVE",
    })
      .select("_id designation")
      .sort({ createdAt: 1 })
      .lean();
    if (!store) redirect("/");
    shopId = store._id.toString();
    storeDesignation = store.designation;
  }


  let initialData: ComponentProps<typeof LiquiditesClient>["initialData"] = null;
  try {
    const result = await getLiquidites(anneeId, shopId);
    if (result.success) {
      initialData = {
        items: (result.data ?? []).map((item) => ({
          _id: item.id,
          shopId: item.shopId,
          anneeId: item.anneeId,
          agentId: "",
          libelle: item.libelle,
          montant: item.montant,
          currency: item.currency,
          type: item.type,
          reference: item.reference,
          dateOperation: item.dateOperation,
          status: item.status,
          description: item.description ?? "",
          createdAt: item.createdAt,
        })),
        anneeLabel: slug,
        storeDesignation,
      };
      /* Graphique : entrées et sorties VALIDÉES, par mois de l'exercice et par devise
         (mêmes lignes que les totaux affichés ; une opération annulée ne compte nulle part). */
      const valid = (result.data ?? []).filter((i) => i.status === "VALIDE");
      initialData.chart = monthlyByCurrency(exerciceMonths(annee.debut, annee.fin), [
        { id: "ENTREE", label: "Entrées", lines: valid.filter((i) => i.type === "ENTREE").map((i) => ({ date: i.dateOperation, amount: i.montant, currency: i.currency })) },
        { id: "SORTIE", label: "Sorties", lines: valid.filter((i) => i.type === "SORTIE").map((i) => ({ date: i.dateOperation, amount: i.montant, currency: i.currency })) },
      ]);
    }
  } catch {
    /* actions pas encore disponibles – sera résolu après merge Agent 2 */
  }

  return (
    <LiquiditesClient
      shopId={shopId}
      anneeId={anneeId}
      slug={slug}
      initialData={initialData}
      role={shell.account.type}
    />
  );
}
