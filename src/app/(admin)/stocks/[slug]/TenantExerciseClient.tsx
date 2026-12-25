"use client";

import { exerciceDays } from "@/lib/business/exercice";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { reviewSupplyRequest } from "@/actions/workspace.actions";
import ActionMenu from "@/components/console/ActionMenu";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import MoneyFigure from "@/components/console/MoneyFigure";
import StatCard from "@/components/console/StatCard";
import { Avatar, Empty, PageHeader, Panel, Segmented, StatusPill, cx, list, pillButton, rise } from "@/components/console/ui";
import DashboardRealtimeUpdater from "@/components/ecommerce/DashboardRealtimeUpdater";
import { Drawer } from "@/components/ui/drawer";
import { useCurrency } from "@/context/CurrencyContext";
import { BoxCubeIcon, CheckCircleIcon, CloseLineIcon, FolderIcon, ListIcon, TimeIcon } from "@/icons";
import { SUPPLY_LABEL, SUPPLY_TONE, exerciseTitle, type SupplyRequestItem, type SupplyStatus, type TenantExerciseStock } from "@/lib/stocks/types";
import { ConfirmDrawer, Notice, StockLinesPanel, hasPriceIn, lineValue, plural, quantitiesByProduct, shortLabel } from "../stock-ui";

const dateTime = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

type Review = { request: SupplyRequestItem; decision: "APPROVED" | "REJECTED" };

export default function TenantExerciseClient({ data }: { data: TenantExerciseStock }) {
  const router = useRouter();
  const { preference } = useCurrency();
  const [filter, setFilter] = useState<"ALL" | SupplyStatus>(data.counts.PENDING > 0 ? "PENDING" : "ALL");
  const [detail, setDetail] = useState<SupplyRequestItem | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const { annee, lines, counts, requests } = data;
  const title = exerciseTitle(annee.label);

  const value = useMemo(() => lines.flatMap((l) => lineValue(l, l.qte, preference)), [lines, preference]);
  const units = lines.reduce((n, l) => n + l.qte, 0);
  const unpriced = lines.filter((l) => !hasPriceIn(l, preference)).length;
  const topQty = useMemo(() => quantitiesByProduct(lines, 10), [lines]);

  // Heure figée au premier rendu (règle de pureté React 19).
  const [now] = useState(() => Date.now());
  const end = new Date(annee.fin).getTime();
  const start0 = new Date(annee.debut).getTime();
  const daysLeft = Math.max(0, Math.ceil((end - now) / 86_400_000));
  const elapsed = end > start0 ? Math.min(100, Math.max(0, Math.round(((now - start0) / (end - start0)) * 100))) : 0;

  const shown = filter === "ALL" ? requests : requests.filter((r) => r.status === filter);
  const totalRequests = counts.PENDING + counts.APPROVED + counts.REJECTED + counts.CANCELLED;

  const askReview = (request: SupplyRequestItem, decision: Review["decision"]) => {
    setError("");
    setDetail(null);
    setReview({ request, decision });
  };

  const confirmReview = () => {
    if (!review) return;
    start(async () => {
      const res = await reviewSupplyRequest(review.request.id, review.decision);
      if (!res.success) {
        setError(res.message);
        return;
      }
      setReview(null);
      setNotice({ ok: true, text: res.message });
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Nouvelle demande ou décision ailleurs : les agrégats sont relus côté serveur. */}
      <DashboardRealtimeUpdater resource="stocks" event="stock.requested" />
      <DashboardRealtimeUpdater resource="stocks" event="stock.updated" />

      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Stocks", href: "/stocks" }, { label: title }]}
        title={title}
        subtitle="Stock de vos points de vente et demandes d'approvisionnement de vos vendeurs."
        actions={
          counts.PENDING > 0 ? (
            <a href="#demandes" onClick={() => setFilter("PENDING")} className={pillButton.primary}>
              <span className={pillButton.primaryIcon}>
                <CheckCircleIcon aria-hidden="true" />
              </span>
              Valider {counts.PENDING} {plural(counts.PENDING, "demande", "demandes")}
            </a>
          ) : undefined
        }
      />

      {notice && (
        <Notice ok={notice.ok} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<TimeIcon />} iconColor="warning" label="Demandes en attente" value={counts.PENDING.toLocaleString("fr-FR")} hint={counts.PENDING > 0 ? "À valider ou rejeter" : "Rien à valider"} />
        <StatCard index={2} icon={<CheckCircleIcon />} iconColor="success" label="Demandes approuvées" value={counts.APPROVED.toLocaleString("fr-FR")} hint="Stock incrémenté" />
        <StatCard index={3} icon={<CloseLineIcon />} iconColor="error" label="Rejetées ou annulées" value={(counts.REJECTED + counts.CANCELLED).toLocaleString("fr-FR")} hint={`${counts.REJECTED} ${plural(counts.REJECTED, "rejetée", "rejetées")} · ${counts.CANCELLED} ${plural(counts.CANCELLED, "annulée", "annulées")}`} />
        <StatCard index={4} icon={<BoxCubeIcon />} label="Unités en stock" value={units.toLocaleString("fr-FR")} hint={`${lines.length} ${plural(lines.length, "ligne", "lignes")} · ${data.stores.length} ${plural(data.stores.length, "point de vente", "points de vente")}`} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Carte héros : l'exercice et la valeur de son stock */}
        <section style={rise(5)} className="platform-rise relative flex flex-col overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] lg:col-span-4">
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/[0.06]" />
          <div className="relative flex h-full flex-col">
            <p className="text-sm text-white/75">
              Du {exerciceDays(annee.debut, annee.fin, "2-digit").debut} au {exerciceDays(annee.debut, annee.fin, "2-digit").fin}
            </p>
            <h2 className="mt-1 text-[17px] font-normal">Valeur du stock</h2>
            <div className="num mt-5 text-[40px] font-light leading-none">
              <MoneyFigure lines={value} emptyLabel="Aucune valeur" secondaryClassName="text-xl" />
            </div>
            <p className="mt-3 text-sm text-white/75">{unpriced > 0 ? `${unpriced} ${plural(unpriced, "ligne sans prix, non comptée", "lignes sans prix, non comptées")}` : "Quantités × prix de vente"}</p>
            <div className="mt-auto pt-6">
              <div className="flex items-end justify-between text-xs text-white/75">
                <span>{annee.status === "ACTIVE" ? `${daysLeft} ${plural(daysLeft, "jour restant", "jours restants")}` : "Exercice terminé ou en attente"}</span>
                <span className="num">{elapsed}% écoulé</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-white/80" style={{ width: `${elapsed}%` }} />
              </div>
            </div>
          </div>
        </section>

        <Panel index={6} className="lg:col-span-8">
          {topQty.length > 0 ? (
            <BarSeriesChart
              categories={topQty.map((q) => shortLabel(q.label))}
              series={[{ id: "qte", label: "Quantités", data: topQty.map((q) => q.qte) }]}
              highlight={0}
              height={260}
              title={
                <>
                  <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Articles les plus en stock</h2>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">Unités, toutes boutiques confondues · 10 premiers</p>
                </>
              }
            />
          ) : (
            <>
              <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Articles les plus en stock</h2>
              <Empty icon={<BoxCubeIcon />} title="Aucun stock sur cet exercice" hint="Le graphique se remplit dès qu'un article est affecté à un point de vente." action={<Link href="/stores" className="text-sm text-brand-600 hover:underline dark:text-brand-300">Voir les points de vente</Link>} />
            </>
          )}
        </Panel>
      </div>

      <div id="demandes" className="scroll-mt-24">
        <Panel index={7} title="Demandes d'approvisionnement" subtitle={`${totalRequests} ${plural(totalRequests, "demande", "demandes")} sur l'exercice${requests.length < totalRequests ? ` · les ${requests.length} plus récentes affichées` : ""}`}>
          <div className="mb-4">
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { value: "ALL", label: "Toutes", count: totalRequests },
                { value: "PENDING", label: "En attente", count: counts.PENDING },
                { value: "APPROVED", label: "Approuvées", count: counts.APPROVED },
                { value: "REJECTED", label: "Rejetées", count: counts.REJECTED },
                { value: "CANCELLED", label: "Annulées", count: counts.CANCELLED },
              ]}
            />
          </div>
          {shown.length === 0 ? (
            <Empty
              icon={<ListIcon />}
              title={filter === "PENDING" ? "Aucune demande à valider" : "Aucune demande"}
              hint="Les vendeurs envoient une demande depuis leur espace quand leur boutique doit recevoir de la marchandise."
              action={filter !== "ALL" ? <button type="button" onClick={() => setFilter("ALL")} className="text-sm text-brand-600 hover:underline dark:text-brand-300">Afficher toutes les demandes</button> : undefined}
            />
          ) : (
            <ul className={list.grid}>
              {shown.map((r) => {
                const qty = r.products.reduce((n, p) => n + p.qte, 0);
                return (
                  <li key={r.id} className={cx(list.card, "hover:z-20 focus-within:z-20")}>
                    <div className="flex items-start gap-3">
                      <Avatar name={r.storeDesignation} seed={r.storeId} />
                      <div className="min-w-0 flex-1">
                        <button type="button" onClick={() => setDetail(r)} className={cx(list.title, list.stretched, "block w-full text-left")}>
                          {r.storeDesignation}
                        </button>
                        <p className={cx(list.sub, "font-mono")}>{r.reference}</p>
                      </div>
                      <div className="relative z-10 -mr-1 -mt-1">
                        <ActionMenu
                          label={`Actions pour la demande ${r.reference}`}
                          items={[
                            { label: "Voir le détail", onClick: () => setDetail(r) },
                            { label: "Approuver et incrémenter le stock", onClick: () => askReview(r, "APPROVED"), hidden: r.status !== "PENDING" },
                            { label: "Rejeter", onClick: () => askReview(r, "REJECTED"), danger: true, hidden: r.status !== "PENDING" },
                          ]}
                        />
                      </div>
                    </div>
                    <p className="mt-3 truncate text-sm text-gray-600 dark:text-gray-300">
                      {r.products.slice(0, 2).map((p) => `${p.designation} × ${p.qte}`).join(", ")}
                      {r.products.length > 2 && ` +${r.products.length - 2}`}
                    </p>
                    <div className="mt-3 flex items-end justify-between gap-3">
                      <p className={list.amount}>
                        {qty.toLocaleString("fr-FR")} <span className="text-sm text-gray-500 dark:text-gray-400">{plural(qty, "unité", "unités")}</span>
                      </p>
                      <StatusPill tone={SUPPLY_TONE[r.status]}>{SUPPLY_LABEL[r.status]}</StatusPill>
                    </div>
                    <p className={cx(list.meta, "mt-2")}>Demandée le {dateTime(r.createdAt)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <StockLinesPanel
        index={8}
        lines={lines}
        title="Stock par point de vente"
        subtitle="Ruptures et stocks faibles en premier. Cliquez sur un article pour sa fiche."
        productHref={(l) => `/products?search=${encodeURIComponent(l.code)}`}
        empty={<Empty icon={<FolderIcon />} title="Aucun stock sur cet exercice" hint="Associez des articles à un point de vente pour suivre leurs quantités." action={<Link href="/stores" className={cx(pillButton.primary, "pl-5")}>Voir les points de vente</Link>} />}
      />

      {/* Détail d'une demande */}
      <Drawer isOpen={!!detail} onClose={() => setDetail(null)} title={detail ? `Demande ${detail.reference}` : "Demande"} description={detail ? `${detail.storeDesignation} · ${dateTime(detail.createdAt)}` : undefined}>
        {detail && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <StatusPill tone={SUPPLY_TONE[detail.status]}>{SUPPLY_LABEL[detail.status]}</StatusPill>
              {detail.reviewedAt && <span className="text-xs text-gray-500 dark:text-gray-400">Traitée le {dateTime(detail.reviewedAt)}</span>}
            </div>
            <ul className="flex flex-col gap-2">
              {detail.products.map((p, i) => (
                <li key={`${p.id}-${i}`} className="flex items-center gap-3 rounded-[20px] bg-gray-50 p-3 dark:bg-white/[0.03]">
                  <Avatar name={p.designation} seed={p.id} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-gray-900 dark:text-white">{p.designation}</p>
                    {p.code && <p className={list.meta}>{p.code}</p>}
                  </div>
                  <p className="num shrink-0 text-[17px] font-light text-gray-900 dark:text-white">× {p.qte.toLocaleString("fr-FR")}</p>
                </li>
              ))}
            </ul>
            {detail.description && <p className="whitespace-pre-wrap break-words rounded-[20px] bg-gray-50 p-4 text-sm text-gray-600 dark:bg-white/[0.03] dark:text-gray-300">{detail.description}</p>}
            {detail.status === "PENDING" && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => askReview(detail, "APPROVED")} className={cx(pillButton.primary, "pl-5")}>
                  Approuver
                </button>
                <button type="button" onClick={() => askReview(detail, "REJECTED")} className={cx(pillButton.ghost, "text-error-600 dark:text-error-400")}>
                  Rejeter
                </button>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDrawer
        isOpen={!!review}
        title={review?.decision === "APPROVED" ? "Approuver la demande" : "Rejeter la demande"}
        description={
          review?.decision === "APPROVED"
            ? `Le stock de ${review.request.storeDesignation} sera augmenté des quantités demandées (${review.request.products.length} ${plural(review.request.products.length, "article", "articles")}). Cette décision est définitive.`
            : `La demande ${review?.request.reference ?? ""} sera rejetée : le stock ne change pas. Cette décision est définitive.`
        }
        confirmLabel={review?.decision === "APPROVED" ? "Approuver" : "Rejeter"}
        danger={review?.decision === "REJECTED"}
        loading={pending}
        error={error}
        onCancel={() => setReview(null)}
        onConfirm={confirmReview}
      />
    </div>
  );
}
