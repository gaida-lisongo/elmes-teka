"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import EmptyState from "@/components/common/EmptyState";
import Money from "@/components/common/Money";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import Label from "@/components/form/Label";
import Badge from "@/components/ui/badge/Badge";
import { DownloadIcon } from "@/icons";
import { isCurrency } from "@/lib/utils/money";

import { exportDossierFinancement } from "@/actions/exports.actions";

/* ── Types locaux ─────────────────────────────────────────── */

type OperationType =
  | "COMMANDE"
  | "DEPENSE"
  | "LIQUIDITE"
  | "CREANCE"
  | "DETTE"
  | "FONDS"
  | "IMMOBILISATION";

interface JournalEntry {
  _id: string;
  date: string;
  type: OperationType;
  libelle: string;
  montant: number;
  currency: string;
  reference: string;
  shopDesignation?: string;
}

interface JournalData {
  items: JournalEntry[];
  total: number;
  page: number;
  totalPages: number;
}

const TYPE_LABEL: Record<OperationType, string> = {
  COMMANDE: "Commande",
  DEPENSE: "Dépense",
  LIQUIDITE: "Liquidité",
  CREANCE: "Créance",
  DETTE: "Dette",
  FONDS: "Fonds",
  IMMOBILISATION: "Immobilisation",
};

const TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "", label: "Tous les types" },
  { value: "COMMANDE", label: "Commandes" },
  { value: "DEPENSE", label: "Dépenses" },
  { value: "LIQUIDITE", label: "Liquidités" },
  { value: "CREANCE", label: "Créances" },
  { value: "DETTE", label: "Dettes" },
  { value: "FONDS", label: "Fonds" },
  { value: "IMMOBILISATION", label: "Immobilisations" },
];

const fieldClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-body text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const btnSecondary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 text-body font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800";

/* ── Composant ────────────────────────────────────────────── */

export default function JournalClient({
  initialData,
  anneeId,
  exerciceSlug,
  exerciceLabel,
}: {
  initialData: JournalData | null;
  anneeId: string | null;
  exerciceSlug: string | null;
  exerciceLabel: string | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const handlePdfExport = async () => {
    if (!anneeId) return;
    setPdfLoading(true);
    setPdfError(null);
    try {
      const result = await exportDossierFinancement(anneeId);
      if (!result.success) {
        setPdfError(result.message);
        return;
      }
      const blob = new Blob([new Uint8Array(result.data.buffer)], {
        type: "application/pdf",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.data.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setPdfError("Le dossier PDF n'a pas pu être généré. Réessayez dans un instant.");
    } finally {
      setPdfLoading(false);
    }
  };

  const currentType = searchParams.get("type") ?? "";
  const currentPage = Number(searchParams.get("page") ?? "1");

  const items: JournalEntry[] = initialData?.items ?? [];
  const totalPages = initialData?.totalPages ?? 1;

  const navigate = (type: string, page: number) => {
    const params = new URLSearchParams();
    if (exerciceSlug) params.set("exercice", exerciceSlug);
    if (type) params.set("type", type);
    if (page > 1) params.set("page", String(page));
    startTransition(() => {
      router.push(`/comptabilite/journal?${params.toString()}`);
    });
  };

  return (
    <ResourcePageShell
      title="Journal comptable"
      breadcrumbs={<PageBreadcrumb pageTitle="Journal comptable" />}
      description={`${exerciceLabel ? `Exercice ${exerciceLabel}. ` : ""}Toutes les opérations, dans l'ordre. Chaque montant est affiché dans la devise où il a été saisi, sans conversion.`}
      filters={
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1 sm:flex-none">
            <Label htmlFor="journal-type">Type d&apos;opération</Label>
            <select
              id="journal-type"
              value={currentType}
              onChange={(e) => navigate(e.target.value, 1)}
              className={fieldClass}
            >
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          {initialData && (
            <p className="pb-3 text-body text-gray-600 dark:text-gray-400">
              {initialData.total} opération{initialData.total !== 1 ? "s" : ""}
            </p>
          )}
          {anneeId && (
            <button
              type="button"
              onClick={handlePdfExport}
              disabled={pdfLoading}
              className={`${btnSecondary} sm:ml-auto`}
            >
              <DownloadIcon aria-hidden="true" />
              {pdfLoading ? "Génération du PDF…" : "Dossier PDF"}
            </button>
          )}
          {pdfError && (
            <p role="alert" className="w-full text-body text-error-600 dark:text-error-400">
              {pdfError}
            </p>
          )}
        </div>
      }
      content={
        items.length === 0 ? (
          <div className="rounded-xl border border-gray-200 dark:border-gray-800">
            <EmptyState
              title={currentType ? "Aucune opération de ce type" : "Le journal est vide"}
              description={
                currentType
                  ? "Choisissez un autre type, ou affichez toutes les opérations."
                  : "Les ventes, dépenses et opérations d'argent de cet exercice apparaîtront ici dès qu'elles seront enregistrées."
              }
              action={
                currentType
                  ? { label: "Voir toutes les opérations", onClick: () => navigate("", 1) }
                  : { label: "Aller aux liquidités", href: exerciceSlug ? `/liquidites/${exerciceSlug}` : "/dashboard" }
              }
            />
          </div>
        ) : (
          <div className="max-w-full overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[760px] text-body">
              <thead className="bg-gray-50 text-left font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                <tr>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3">Type</th>
                  <th scope="col" className="px-4 py-3">Libellé</th>
                  <th scope="col" className="px-4 py-3">Boutique</th>
                  <th scope="col" className="px-4 py-3">Référence</th>
                  <th scope="col" className="px-4 py-3 text-right">Montant (devise d&apos;origine)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {items.map((entry) => (
                  <tr
                    key={entry._id}
                    className="bg-white hover:bg-gray-50 dark:bg-gray-900 dark:hover:bg-gray-800"
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-gray-600 dark:text-gray-300">
                      {new Date(entry.date).toLocaleDateString("fr-FR")}
                    </td>
                    <td className="px-4 py-3">
                      <Badge color="light">
                        {TYPE_LABEL[entry.type] ?? entry.type}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                      {entry.libelle}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {entry.shopDesignation ?? "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-gray-500 dark:text-gray-400">
                      {entry.reference}
                    </td>
                    <td className="px-4 py-3 text-right font-medium">
                      {isCurrency(entry.currency) ? (
                        <Money amount={entry.montant} currency={entry.currency} nativeOnly />
                      ) : (
                        `${entry.montant} ${entry.currency}`
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      }
      pagination={
        totalPages > 1 ? (
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => navigate(currentType, currentPage - 1)}
              className={`${btnSecondary} disabled:opacity-40`}
            >
              Précédent
            </button>
            <span className="text-body text-gray-600 dark:text-gray-400">
              Page {currentPage} sur {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => navigate(currentType, currentPage + 1)}
              className={`${btnSecondary} disabled:opacity-40`}
            >
              Suivant
            </button>
          </div>
        ) : undefined
      }
    />
  );
}
