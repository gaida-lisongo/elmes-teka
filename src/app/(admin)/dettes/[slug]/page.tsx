import type { Metadata } from "next";
import type { ComponentProps } from "react";
import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";
import { Types } from "mongoose";

import { getAdminShellAccount } from "@/lib/auth/admin-shell";
import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";
import Store from "@/lib/models/Store";
import DettesClient from "./DettesClient";
import { exerciceMonths, monthlyByCurrency } from "@/lib/argent/aggregate";

import { getDettes } from "@/actions/dettes.actions";

export const metadata: Metadata = { title: "Dettes | ELMES-TEKA" };

export default async function DettesPage({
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


  let initialData: ComponentProps<typeof DettesClient>["initialData"] = null;
  try {
    const result = await getDettes(anneeId, shopId);
    if (result.success) {
      initialData = {
        items: (result.data ?? []).map((item) => ({
          _id: item.id,
          shopId: item.shopId,
          anneeId: item.anneeId,
          fournisseurNom: item.fournisseurNom,
          fournisseurTel: item.fournisseurTel ?? "",
          designation: item.designation,
          montant: item.montant,
          currency: item.currency,
          dateEcheance: item.dateEcheance,
          dateCreation: item.dateCreation,
          status: item.status,
          reference: item.reference,
          description: item.description ?? "",
          createdAt: item.createdAt,
        })),
        anneeLabel: slug,
        storeDesignation,
      };      /* Graphique : reste à payer (dettes EN COURS, hors litiges) par mois d'échéance et par devise. */
      initialData.chart = monthlyByCurrency(exerciceMonths(annee.debut, annee.fin), [
        { id: "EN_COURS", label: "À payer", lines: (result.data ?? []).filter((i) => i.status === "EN_COURS").map((i) => ({ date: i.dateEcheance, amount: i.montant, currency: i.currency })) },
      ]);
    }
  } catch {
    /* actions pas encore disponibles – sera résolu après merge Agent 2 */
  }

  return (
    <DettesClient
      shopId={shopId}
      anneeId={anneeId}
      slug={slug}
      initialData={initialData}
      role={shell.account.type}
    />
  );
}
