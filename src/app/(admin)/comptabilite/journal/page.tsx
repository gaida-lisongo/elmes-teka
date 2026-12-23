import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Types } from "mongoose";

import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import { hasPlanFeature } from "@/lib/payments/plans";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import connectToDb from "@/lib/utils/db";
import Store from "@/lib/models/Store";
import { resolveExercice } from "@/lib/utils/exercice-param";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { isCurrency } from "@/lib/utils/money";
import { getExerciseSummary, getJournalDetails, type ExerciseSummary } from "@/lib/bilan/summary";
import { getJournalOperations } from "@/actions/comptabilite.actions";
import JournalClient, { type JournalItem } from "./JournalClient";
import { OPERATION_TYPES, isOperationType, prettyLibelle, type Direction, type OperationType } from "./labels";

export const metadata: Metadata = { title: "Journal | ELMES-TEKA" };

const PAGE_SIZE = 48;

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; sens?: string; q?: string; page?: string; exercice?: string | string[] }>;
}) {
  const subscription = await redirectIfNoSubscription();
  let tenantId: string;
  try {
    tenantId = (await requireTenantSession()).tenantId;
  } catch {
    redirect("/");
  }

  const sp = await searchParams;
  const typeFilter = isOperationType(sp.type) ? sp.type : "";
  const sensFilter: Direction | "" = sp.sens === "IN" || sp.sens === "OUT" || sp.sens === "NONE" ? sp.sens : "";
  const query = (sp.q ?? "").trim().slice(0, 80);
  const requestedPage = Math.max(1, Number(sp.page) || 1);

  await connectToDb();
  const annee = await resolveExercice(tenantId!, sp.exercice);

  let summary: ExerciseSummary | null = null;
  let data: {
    items: JournalItem[];
    total: number;
    all: number;
    page: number;
    totalPages: number;
    typeCounts: Record<OperationType, number>;
    sensCounts: Record<Direction, number>;
  } | null = null;
  let loadError = false;

  if (annee) {
    const anneeId = annee._id.toString();
    const { match } = await getCurrencyScope();
    const [result, details, sum] = await Promise.all([
      getJournalOperations(anneeId),
      getJournalDetails(tenantId!, anneeId).catch(() => ({}) as Awaited<ReturnType<typeof getJournalDetails>>),
      getExerciseSummary(tenantId!, annee, match).catch(() => null),
    ]);
    summary = sum;

    if (!result.success) {
      loadError = true;
    } else {
      const shopIds = [...new Set(result.data.map((e) => e.shopId).filter((id) => Types.ObjectId.isValid(id)))];
      const stores = shopIds.length
        ? await Store.find({ tenantId: new Types.ObjectId(tenantId!), _id: { $in: shopIds.map((id) => new Types.ObjectId(id)) } })
            .select("_id designation")
            .lean()
        : [];
      const storeName: Record<string, string> = Object.fromEntries(stores.map((s) => [s._id.toString(), s.designation]));

      // Ordre d'affichage : les plus récentes d'abord. Les montants restent ceux de l'action.
      const all: JournalItem[] = result.data
        .map((e, i) => {
          const d = details[`${e.type}:${e.reference}`];
          // Sens renvoyé par l'action quand elle le fournit (correction de l'agent Calculs), sinon relu en base.
          const sens = (e as { sens?: string }).sens;
          const fromAction: Direction | null = sens === "ENTREE" ? "IN" : sens === "SORTIE" ? "OUT" : sens === "ENGAGEMENT" ? "NONE" : null;
          return {
            id: `${e.type}-${e.reference}-${i}`,
            date: e.date,
            type: e.type as OperationType,
            libelle: prettyLibelle(e.libelle),
            montant: e.montant,
            currency: isCurrency(e.currency) ? e.currency : null,
            rawCurrency: e.currency,
            reference: e.reference,
            shop: storeName[e.shopId] ?? null,
            direction: (fromAction ?? d?.direction ?? (e.type === "DEPENSE" ? "OUT" : e.type === "CREANCE" || e.type === "DETTE" ? "NONE" : "IN")) as Direction,
            status: d?.status ?? null,
          };
        })
        .reverse();

      const typeCounts = Object.fromEntries(OPERATION_TYPES.map((t) => [t, all.filter((e) => e.type === t).length])) as Record<OperationType, number>;
      const q = query.toLocaleLowerCase("fr");
      const filtered = all.filter(
        (e) =>
          (!typeFilter || e.type === typeFilter) &&
          (!q || e.libelle.toLocaleLowerCase("fr").includes(q) || e.reference.toLocaleLowerCase("fr").includes(q) || (e.shop ?? "").toLocaleLowerCase("fr").includes(q))
      );
      const sensCounts = { IN: 0, OUT: 0, NONE: 0 } as Record<Direction, number>;
      for (const e of filtered) sensCounts[e.direction]++;
      const rows = sensFilter ? filtered.filter((e) => e.direction === sensFilter) : filtered;
      const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
      const page = Math.min(requestedPage, totalPages);
      data = {
        items: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
        total: rows.length,
        all: all.length,
        page,
        totalPages,
        typeCounts,
        sensCounts,
      };
    }
  }

  return (
    <JournalClient
      data={data}
      summary={summary}
      loadError={loadError}
      canExportDossier={hasPlanFeature(subscription.plan, "advancedReports")}
      filters={{ type: typeFilter, sens: sensFilter, q: query }}
      exercice={
        annee
          ? {
              id: annee._id.toString(),
              slug: annee.slug,
              label: annee.debut.getFullYear() === annee.fin.getFullYear() ? `Exercice ${annee.debut.getFullYear()}` : `Exercice ${annee.debut.getFullYear()}-${annee.fin.getFullYear()}`,
              debut: annee.debut.toISOString(),
              fin: annee.fin.toISOString(),
            }
          : null
      }
    />
  );
}
