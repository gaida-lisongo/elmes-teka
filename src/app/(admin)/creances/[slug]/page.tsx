import type { Metadata } from "next";
import type { ComponentProps } from "react";
import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { redirect } from "next/navigation";
import { Types } from "mongoose";

import { getAdminShellAccount } from "@/lib/auth/admin-shell";
import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";
import Store from "@/lib/models/Store";
import Customer from "@/lib/models/Customer";
import CreancesClient from "./CreancesClient";
import { exerciceMonths, monthlyByCurrency } from "@/lib/argent/aggregate";

import { getCreances } from "@/actions/creances.actions";

export const metadata: Metadata = { title: "Créances | ELMES-TEKA" };

export default async function CreancesPage({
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

  const customersRaw = await Customer.find({
    tenantId: new Types.ObjectId(tenantId),
  })
    .select("_id name")
    .sort({ name: 1 })
    .lean();

  const clients = customersRaw.map((c) => ({
    id: c._id.toString(),
    nom: c.name,
  }));


  let initialData: ComponentProps<typeof CreancesClient>["initialData"] = null;
  try {
    const result = await getCreances(anneeId, shopId);
    if (result.success) {
      initialData = {
        items: (result.data ?? []).map((item) => ({
          _id: item.id,
          shopId: item.shopId,
          anneeId: item.anneeId,
          clientId: item.clientId,
          clientNom: item.clientNom ?? "",
          commandeId: item.commandeId ?? undefined,
          montant: item.montant,
          currency: item.currency,
          dateEcheance: item.dateEcheance,
          dateCreation: item.dateCreation,
          status: item.status,
          reference: item.reference,
          description: item.description ?? "",
          createdAt: item.createdAt,
        })),
        clients,
        anneeLabel: slug,
        storeDesignation,
      };      /* Graphique : reste à encaisser (créances EN COURS, hors contentieux) par mois d'échéance et par devise. */
      initialData.chart = monthlyByCurrency(exerciceMonths(annee.debut, annee.fin), [
        { id: "EN_COURS", label: "À encaisser", lines: (result.data ?? []).filter((i) => i.status === "EN_COURS").map((i) => ({ date: i.dateEcheance, amount: i.montant, currency: i.currency })) },
      ]);
    }
  } catch {
    /* actions pas encore disponibles – sera résolu après merge Agent 2 */
  }

  return (
    <CreancesClient
      shopId={shopId}
      anneeId={anneeId}
      slug={slug}
      initialData={initialData}
      role={shell.account.type}
    />
  );
}
