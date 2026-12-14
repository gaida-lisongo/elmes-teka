"use client";

import { useState } from "react";

import EmptyState from "@/components/common/EmptyState";
import Money from "@/components/common/Money";
import { MoneyTotals } from "@/components/common/ArgentSummary";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import Label from "@/components/form/Label";
import Select from "@/components/form/Select";
import Badge from "@/components/ui/badge/Badge";
import { useCurrency } from "@/context/CurrencyContext";
import type { Currency } from "@/lib/utils/money";

interface StockRow {
  storeId: string;
  storeDesignation: string;
  productId: string;
  productDesignation: string;
  qte: number;
  /** Un prix par devise ; vide si aucun prix dans la devise choisie. */
  prix: Array<{ currency: Currency; unitaire: number; total: number }>;
  seuilCritique: number;
}

interface Props {
  anneeLabel: string | null;
  rows: StockRow[];
}

type Level = "critical" | "warning" | "ok";

function stockStatus(qte: number, seuil: number): Level {
  if (qte === 0) return "critical";
  if (seuil > 0) {
    if (qte <= seuil) return "critical";
    if (qte <= seuil * 2) return "warning";
    return "ok";
  }
  if (qte <= 5) return "warning";
  return "ok";
}

const LEVEL_ORDER: Record<Level, number> = { critical: 0, warning: 1, ok: 2 };

function LevelBadge({ qte, level }: { qte: number; level: Level }) {
  if (level === "critical") {
    return <Badge color="error">{qte === 0 ? "Rupture" : "Stock critique"}</Badge>;
  }
  if (level === "warning") return <Badge color="warning">Stock faible</Badge>;
  return <Badge color="success">Suffisant</Badge>;
}

export default function StocksOverviewClient({
  anneeLabel,
  rows,
}: Props) {
  const { preference } = useCurrency();
  const stores = Array.from(
    new Map(rows.map((r) => [r.storeId, r.storeDesignation])).entries(),
  ).map(([id, name]) => ({ id, name }));

  const [selectedStore, setSelectedStore] = useState<string>("all");

  const filtered = (
    selectedStore === "all"
      ? rows
      : rows.filter((r) => r.storeId === selectedStore)
  )
    .map((row) => ({ row, level: stockStatus(row.qte, row.seuilCritique) }))
    // Ruptures et stocks faibles d'abord, puis par boutique et par article.
    .sort(
      (a, b) =>
        LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] ||
        a.row.storeDesignation.localeCompare(b.row.storeDesignation) ||
        a.row.productDesignation.localeCompare(b.row.productDesignation),
    );

  const ruptures = filtered.filter((f) => f.level === "critical").length;
  const faibles = filtered.filter((f) => f.level === "warning").length;
  const sansPrix = filtered.filter((f) => f.row.prix.length === 0).length;
  const valeurLines = filtered.flatMap((f) => f.row.prix.map((p) => ({ amount: p.total, currency: p.currency })));
  const sansPrixLabel = preference === "ALL" ? "Prix non renseigné" : `Pas de prix en ${preference}`;

  return (
    <ResourcePageShell
      title="Stocks"
      description={
        anneeLabel
          ? `Quantités en stock par point de vente, exercice ${anneeLabel}.`
          : undefined
      }
      metrics={
        anneeLabel && rows.length > 0 ? (
          <div className="space-y-2">
            {(ruptures > 0 || faibles > 0) && (
              <p
                role="status"
                className={`rounded-lg border px-4 py-3 text-body ${
                  ruptures > 0
                    ? "border-error-200 bg-error-50 text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400"
                    : "border-warning-200 bg-warning-50 text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400"
                }`}
              >
                {ruptures > 0 && (
                  <span className="font-semibold">
                    {ruptures} article{ruptures > 1 ? "s" : ""} en rupture ou critique
                  </span>
                )}
                {ruptures > 0 && faibles > 0 && " · "}
                {faibles > 0 && (
                  <span>
                    {faibles} article{faibles > 1 ? "s" : ""} à stock faible
                  </span>
                )}
              </p>
            )}
            <p className="text-body text-gray-600 dark:text-gray-400">
              Valeur du stock :{" "}
              <MoneyTotals
                lines={valeurLines}
                className="text-section font-semibold text-brand-800 dark:text-white/90"
              />
              {sansPrix > 0 && (
                <span className="ml-2">
                  ({sansPrix} ligne{sansPrix > 1 ? "s" : ""} sans prix, non comptée{sansPrix > 1 ? "s" : ""})
                </span>
              )}
            </p>
          </div>
        ) : null
      }
      toolbar={
        stores.length > 1 ? (
          <div className="w-full sm:max-w-xs">
            <Label htmlFor="stocks-boutique">Point de vente</Label>
            <Select
              id="stocks-boutique"
              options={[
                { value: "all", label: "Tous les points de vente" },
                ...stores.map((s) => ({ value: s.id, label: s.name })),
              ]}
              defaultValue="all"
              onChange={setSelectedStore}
            />
          </div>
        ) : undefined
      }
      content={
        !anneeLabel ? (
          <EmptyState
            title="Aucun exercice actif"
            description="Créez un exercice pour suivre les stocks de vos points de vente."
            action={{ label: "Créer un exercice", href: "/annees" }}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Aucun stock"
            description="Associez des articles à un point de vente pour suivre leurs quantités."
            action={{ label: "Voir les points de vente", href: "/stores" }}
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="w-full text-body">
              <caption className="sr-only">
                Stocks par point de vente, ruptures et stocks faibles en premier
              </caption>
              <thead className="bg-gray-50 text-left text-body font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                <tr>
                  <th scope="col" className="px-4 py-3">Point de vente</th>
                  <th scope="col" className="px-4 py-3">Article</th>
                  <th scope="col" className="px-4 py-3 text-right">Quantité</th>
                  <th scope="col" className="px-4 py-3">État</th>
                  <th scope="col" className="px-4 py-3 text-right">Prix unitaire</th>
                  <th scope="col" className="px-4 py-3 text-right">Valeur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filtered.map(({ row, level }, i) => (
                  <tr
                    key={`${row.storeId}-${row.productId}-${i}`}
                    className="bg-white hover:bg-gray-50 dark:bg-gray-900 dark:hover:bg-gray-800"
                  >
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-200">
                      {row.storeDesignation}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                      {row.productDesignation}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-gray-800 dark:text-white/90">
                      {row.qte.toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-3">
                      <LevelBadge qte={row.qte} level={level} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {row.prix.length === 0 ? (
                        <span className="text-gray-500">{sansPrixLabel}</span>
                      ) : (
                        row.prix.map((p) => (
                          <div key={p.currency}><Money amount={p.unitaire} currency={p.currency} /></div>
                        ))
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium">
                      {row.prix.length === 0 ? (
                        <span className="text-gray-500">–</span>
                      ) : (
                        row.prix.map((p) => (
                          <div key={p.currency}><Money amount={p.total} currency={p.currency} /></div>
                        ))
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      }
    />
  );
}
