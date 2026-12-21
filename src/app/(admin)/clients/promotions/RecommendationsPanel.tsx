"use client";

import { useState } from "react";

import BarSeriesChart from "@/components/console/BarSeriesChart";
import { Empty, Panel, Segmented, StatusPill, cx, list, pillButton } from "@/components/console/ui";
import { ShootingStarIcon } from "@/icons";
import type { PromotionRecommendation, RecommendResult } from "@/lib/promotions/recommend";

/**
 * Promotions recommandées (règles fixes, sans IA) et répartition des clients par segment RFM.
 * Accessible à tous les plans. « Préparer » ouvre le formulaire pré-rempli : rien n'est créé ni envoyé ici.
 */
export default function RecommendationsPanel({
  results,
  onPrepare,
}: {
  results: RecommendResult[];
  onPrepare: (reco: PromotionRecommendation) => void;
}) {
  const [currency, setCurrency] = useState<string>(results[0]?.currency ?? "USD");
  const [view, setView] = useState<"reco" | "segments">("reco");
  const current = results.find((r) => r.currency === currency) ?? results[0];
  if (!current) return null;

  return (
    <Panel
      index={5}
      title="Promotions recommandées"
      subtitle="Calculées à partir de vos ventes des 12 derniers mois, par règles fixes. Vous relisez et validez avant toute création ou envoi."
    >
      <div id="recommandations" className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "reco", label: "Recommandations", count: current.recommendations.length },
            { value: "segments", label: "Segments", count: current.segments.length },
          ]}
        />
        {results.length > 1 && (
          <Segmented value={currency} onChange={setCurrency} options={results.map((r) => ({ value: r.currency, label: r.currency }))} />
        )}
      </div>

      {view === "segments" ? (
        current.segments.length === 0 ? (
          <Empty icon={<ShootingStarIcon />} title="Aucun client acheteur" hint={`Aucune vente en ${current.currency} sur les 12 derniers mois.`} />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <BarSeriesChart
                categories={current.segments.map((s) => s.name)}
                series={[{ id: "clients", label: "Clients", data: current.segments.map((s) => s.count) }]}
                highlight={0}
                height={240}
              />
            </div>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              {current.segments.map((s) => (
                <li key={s.name} className={list.card}>
                  <p className={list.title}>{s.name}</p>
                  <p className={list.sub}>
                    {s.count} {s.count > 1 ? "clients" : "client"} · {s.sharePct} %
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )
      ) : current.status === "insufficient" || current.recommendations.length === 0 ? (
        <Empty icon={<ShootingStarIcon />} title="Pas encore de recommandation" hint={current.notice ?? "Aucun groupe de clients assez net."} />
      ) : (
        <ul className={list.grid}>
          {current.recommendations.map((r) => (
            <li key={r.id} className={cx(list.card, "gap-3")}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[15px] text-gray-900 dark:text-white">{r.kindLabel}</p>
                  <p className={list.sub}>
                    {r.segmentLabel} · {r.audience.count} {r.audience.count > 1 ? "clients" : "client"}
                  </p>
                </div>
                <StatusPill tone="brand" dot={false}>
                  {r.params.reductionPct > 0 ? `−${r.params.reductionPct} %` : "Sans remise"}
                </StatusPill>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-300">{r.reason}</p>
              <p className="text-sm text-gray-900 dark:text-white">{r.impact.sentence}</p>
              {r.breakEven && <p className={list.meta}>{r.breakEven.sentence}</p>}
              {r.warnings.map((w) => (
                <p key={w} className={list.meta}>
                  {w}
                </p>
              ))}
              <button type="button" onClick={() => onPrepare(r)} className={cx(pillButton.primary, "mt-auto self-start pl-5")}>
                Préparer cette promotion
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
