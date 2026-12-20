"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import ProductSearch, { type ProductResult } from "@/components/auth/ProductSearch";
import Money from "@/components/common/Money";
import ActionMenu from "@/components/console/ActionMenu";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import MoneyFigure from "@/components/console/MoneyFigure";
import StatCard from "@/components/console/StatCard";
import { Avatar, Empty, PageHeader, Panel, StatusPill, cx, list, pillButton, rise } from "@/components/console/ui";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Drawer } from "@/components/ui/drawer";
import { useCurrency } from "@/context/CurrencyContext";
import { AngleLeftIcon, AngleRightIcon, BoxCubeIcon, CheckCircleIcon, CloseLineIcon, DollarLineIcon, ListIcon, PlusIcon, TimeIcon, TrashBinIcon } from "@/icons";
import { cancelSupplyRequest, createSupplyRequest, listSupplyRequests } from "@/actions/workspace.actions";
import { totalsByCurrency } from "@/lib/utils/money";
import { SUPPLY_LABEL, SUPPLY_TONE, exerciseTitle, type StockLine, type SupplyCounts, type SupplyStatus } from "@/lib/stocks/types";
import { ConfirmDrawer, Notice, StockLinesPanel, hasPriceIn, lineValue, plural, quantitiesByProduct, shortLabel } from "../stock-ui";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */
interface SupplyItem {
  id: string;
  reference: string;
  products: Array<{ id: string; designation: string; qte: number }>;
  status: string;
  description: string;
  createdAt: string;
}

interface SupplyData {
  items: SupplyItem[];
  total: number;
  page: number;
  totalPages: number;
  stock: Array<{ productId: string; qte: number }>;
}

interface Props {
  slug: string;
  header: { store: { id: string; designation: string; reference: string }; annee: { id: string; slug: string; debut: string; fin: string } };
  initialData: SupplyData | null;
  /** Stock de la boutique du vendeur (agrégation serveur, périmètre de la session). */
  lines: StockLine[];
  /** Compteurs de SES demandes sur l'exercice. */
  counts: SupplyCounts;
}

const dateTime = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const statusOf = (s: string): SupplyStatus => (s in SUPPLY_LABEL ? (s as SupplyStatus) : "PENDING");
const yearsLabel = (debut: string, fin: string) => `${new Date(debut).getFullYear()} - ${new Date(fin).getFullYear()}`;

/* ------------------------------------------------------------------ */
/*  Espace vendeur : stock de la boutique et demandes d'approvisionnement */
/* ------------------------------------------------------------------ */
export default function StocksClient({ slug, header, initialData, lines, counts }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const { preference } = useCurrency();
  const [data, setData] = useState<SupplyData | null>(initialData);
  // La page serveur relit le cookie de devise et la page demandée après router.refresh().
  const [seen, setSeen] = useState(initialData);
  if (seen !== initialData) {
    setSeen(initialData);
    setData(initialData);
  }

  // Drawer « Nouvelle demande »
  const [open, setOpen] = useState(false);
  const [lineDraft, setLineDraft] = useState<Array<{ productId: string; designation: string; code: string; qte: number }>>([]);
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Détail et annulation
  const [detail, setDetail] = useState<SupplyItem | null>(null);
  const [toCancel, setToCancel] = useState<SupplyItem | null>(null);
  const [cancelError, setCancelError] = useState("");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  /* ---- refresh ---- */
  const page = data?.page ?? 1;
  const refreshData = useCallback(async () => {
    const r = await listSupplyRequests(slug, page, "");
    if (r.success) setData(r.data);
    router.refresh();
  }, [slug, page, router]);

  /* ---- actions ---- */
  const openCreate = () => {
    setOpen(true);
    setMessage("");
    setLineDraft([]);
    setDescription("");
  };

  const addProduct = useCallback((p: ProductResult) => {
    setLineDraft((prev) => (prev.some((l) => l.productId === p.id) ? prev : [...prev, { productId: p.id, designation: p.designation, code: p.code, qte: 1 }]));
  }, []);

  const updateQty = useCallback((index: number, qty: number) => {
    setLineDraft((prev) => prev.map((l, i) => (i === index ? { ...l, qte: Math.max(1, qty) } : l)));
  }, []);

  const removeLine = useCallback((index: number) => {
    setLineDraft((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const submit = async () => {
    setLoading(true);
    const r = await createSupplyRequest(slug, {
      description,
      products: lineDraft.map((l) => ({ productId: l.productId, qte: l.qte })),
    });
    setLoading(false);
    setMessage(r.message);
    if (r.success) {
      setOpen(false);
      setLineDraft([]);
      setDescription("");
      setNotice({ ok: true, text: r.message });
      refreshData();
    }
  };

  const confirmCancel = async () => {
    if (!toCancel) return;
    setLoading(true);
    setCancelError("");
    const r = await cancelSupplyRequest(slug, toCancel.id);
    setLoading(false);
    if (!r.success) return setCancelError(r.message);
    setToCancel(null);
    setNotice({ ok: true, text: r.message });
    refreshData();
  };

  const goPage = (p: number) => router.push(`${pathname}?page=${p}`, { scroll: false });

  /* ---- computed ---- */
  const items: SupplyItem[] = data?.items ?? [];
  const value = useMemo(() => lines.flatMap((l) => lineValue(l, l.qte, preference)), [lines, preference]);
  const unpriced = lines.filter((l) => !hasPriceIn(l, preference)).length;
  const units = lines.reduce((n, l) => n + l.qte, 0);
  const topQty = useMemo(() => quantitiesByProduct(lines, 10), [lines]);
  const byProduct = useMemo(() => new Map(lines.map((l) => [l.productId, l])), [lines]);
  // Valeur estimée d'une demande, par devise, avec les prix existants (jamais convertis).
  const requestValue = (x: SupplyItem) => totalsByCurrency(x.products.flatMap((p) => { const l = byProduct.get(p.id); return l ? lineValue(l, p.qte, preference) : []; }), preference);
  const title = exerciseTitle(yearsLabel(header.annee.debut, header.annee.fin));

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[{ label: "Espace de travail", href: "/dashboard" }, { label: "Stocks" }, { label: title }]}
        title="Stock de ma boutique"
        subtitle={`${header.store.designation} · ${title}. Le stock n'est modifié qu'après validation du patron.`}
        actions={
          <button type="button" onClick={openCreate} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PlusIcon aria-hidden="true" />
            </span>
            Nouvelle demande
          </button>
        }
      />

      {notice && (
        <Notice ok={notice.ok} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<DollarLineIcon />} label="Valeur du stock" value={<MoneyFigure lines={value} emptyLabel="Aucune valeur" />} hint={unpriced > 0 ? `${unpriced} ${plural(unpriced, "article sans prix, non compté", "articles sans prix, non comptés")}` : "Quantités × prix de vente"} />
        <StatCard index={2} icon={<BoxCubeIcon />} label="Articles en stock" value={lines.length.toLocaleString("fr-FR")} hint={`${units.toLocaleString("fr-FR")} ${plural(units, "unité", "unités")}`} />
        <StatCard index={3} icon={<TimeIcon />} iconColor="warning" label="Mes demandes en attente" value={counts.PENDING.toLocaleString("fr-FR")} hint="En attente du patron" />
        <StatCard index={4} icon={<CheckCircleIcon />} iconColor="success" label="Demandes approuvées" value={counts.APPROVED.toLocaleString("fr-FR")} hint={`${counts.REJECTED} ${plural(counts.REJECTED, "rejetée", "rejetées")} · ${counts.CANCELLED} ${plural(counts.CANCELLED, "annulée", "annulées")}`} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <section style={rise(5)} className="platform-rise relative flex flex-col overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] lg:col-span-4">
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/[0.06]" />
          <div className="relative flex h-full flex-col">
            <p className="text-sm text-white/75">{header.store.designation}</p>
            <h2 className="mt-1 text-[17px] font-normal">Unités en stock</h2>
            <p className="num mt-5 text-[40px] font-light leading-none">{units.toLocaleString("fr-FR")}</p>
            <p className="mt-3 text-sm text-white/75">
              {lines.length} {plural(lines.length, "article", "articles")} · {title}
            </p>
            <dl className="mt-auto grid grid-cols-2 gap-3 pt-6">
              <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                <dt className="text-xs text-white/70">En attente</dt>
                <dd className="num mt-1 text-[17px] font-light">{counts.PENDING}</dd>
              </div>
              <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                <dt className="text-xs text-white/70">Approuvées</dt>
                <dd className="num mt-1 text-[17px] font-light">{counts.APPROVED}</dd>
              </div>
            </dl>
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
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">Unités dans ma boutique · 10 premiers</p>
                </>
              }
            />
          ) : (
            <>
              <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Articles les plus en stock</h2>
              <Empty icon={<BoxCubeIcon />} title="Aucun article en stock" hint="Demandez un approvisionnement pour recevoir de la marchandise." action={<button type="button" onClick={openCreate} className={cx(pillButton.primary, "pl-5")}>Nouvelle demande</button>} />
            </>
          )}
        </Panel>
      </div>

      <Panel index={7} title="Mes demandes d'approvisionnement" subtitle={`${data?.total ?? 0} ${plural(data?.total ?? 0, "demande", "demandes")} sur l'exercice`}>
        {items.length === 0 ? (
          <Empty icon={<ListIcon />} title="Aucune demande d'approvisionnement" hint="Créez une demande lorsque la boutique doit recevoir de nouvelles marchandises." action={<button type="button" onClick={openCreate} className={cx(pillButton.primary, "pl-5")}>Nouvelle demande</button>} />
        ) : (
          <ul className={list.grid}>
            {items.map((x) => {
              const st = statusOf(x.status);
              const totals = requestValue(x);
              const qty = x.products.reduce((n, p) => n + p.qte, 0);
              return (
                <li key={x.id} className={cx(list.card, "hover:z-20 focus-within:z-20", st === "CANCELLED" && "opacity-70")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => setDetail(x)} className={cx(list.title, list.stretched, "block w-full text-left font-mono text-sm")}>
                        {x.reference}
                      </button>
                      <p className={list.sub}>
                        {x.products.slice(0, 2).map((p) => `${p.designation} × ${p.qte}`).join(", ")}
                        {x.products.length > 2 && ` +${x.products.length - 2}`}
                      </p>
                    </div>
                    <div className="relative z-10 -mr-1 -mt-1">
                      <ActionMenu
                        label={`Actions pour la demande ${x.reference}`}
                        items={[
                          { label: "Voir le détail", onClick: () => setDetail(x) },
                          { label: "Annuler la demande", danger: true, hidden: st !== "PENDING", onClick: () => { setCancelError(""); setToCancel(x); } },
                        ]}
                      />
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <p className={list.amount}>
                      {qty.toLocaleString("fr-FR")} <span className="text-sm text-gray-500 dark:text-gray-400">{plural(qty, "unité", "unités")}</span>
                    </p>
                    <StatusPill tone={SUPPLY_TONE[st]}>{SUPPLY_LABEL[st]}</StatusPill>
                  </div>
                  <p className={cx(list.meta, "mt-2")}>
                    {dateTime(x.createdAt)}
                    {totals.length > 0 && (
                      <>
                        {" · valeur estimée "}
                        {totals.map((t, i) => (
                          <span key={t.currency}>
                            {i > 0 && " · "}
                            <Money amount={t.amount} currency={t.currency} />
                          </span>
                        ))}
                      </>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        {data && data.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Page {data.page} sur {data.totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={data.page <= 1} onClick={() => goPage(data.page - 1)} aria-label="Page précédente" className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300">
                <AngleLeftIcon aria-hidden="true" className="h-4 w-4" />
              </button>
              <button type="button" disabled={data.page >= data.totalPages} onClick={() => goPage(data.page + 1)} aria-label="Page suivante" className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300">
                <AngleRightIcon aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </Panel>

      <StockLinesPanel
        index={8}
        lines={lines}
        title="Stock de la boutique"
        subtitle="Ruptures et stocks faibles en premier."
        showStore={false}
        empty={<Empty icon={<BoxCubeIcon />} title="Aucun article en stock" hint="Le patron affecte les articles à la boutique ; demandez un approvisionnement si besoin." />}
      />

      {/* Détail d'une demande */}
      <Drawer isOpen={!!detail} onClose={() => setDetail(null)} title={detail ? `Demande ${detail.reference}` : "Demande"} description={detail ? dateTime(detail.createdAt) : undefined}>
        {detail && (
          <div className="space-y-5">
            <StatusPill tone={SUPPLY_TONE[statusOf(detail.status)]}>{SUPPLY_LABEL[statusOf(detail.status)]}</StatusPill>
            <ul className="flex flex-col gap-2">
              {detail.products.map((p, i) => (
                <li key={`${p.id}-${i}`} className="flex items-center gap-3 rounded-[20px] bg-gray-50 p-3 dark:bg-white/[0.03]">
                  <Avatar name={p.designation ?? "Article"} seed={p.id} size="sm" />
                  <p className="min-w-0 flex-1 truncate text-sm text-gray-900 dark:text-white">{p.designation}</p>
                  <p className="num shrink-0 text-[17px] font-light text-gray-900 dark:text-white">× {p.qte.toLocaleString("fr-FR")}</p>
                </li>
              ))}
            </ul>
            {requestValue(detail).length > 0 && (
              <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <p className="text-xs text-gray-500 dark:text-gray-400">Valeur estimée</p>
                <div className="num mt-1.5 text-[22px] font-light text-gray-900 dark:text-white">
                  <MoneyFigure lines={requestValue(detail)} secondaryClassName="text-sm" />
                </div>
              </div>
            )}
            {detail.description && <p className="whitespace-pre-wrap break-words rounded-[20px] bg-gray-50 p-4 text-sm text-gray-600 dark:bg-white/[0.03] dark:text-gray-300">{detail.description}</p>}
            {statusOf(detail.status) === "PENDING" && (
              <button type="button" onClick={() => { setCancelError(""); setToCancel(detail); setDetail(null); }} className={cx(pillButton.ghost, "text-error-600 dark:text-error-400")}>
                Annuler la demande
              </button>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDrawer
        isOpen={!!toCancel}
        title="Annuler la demande"
        description={`La demande ${toCancel?.reference ?? ""} sera annulée. Le patron ne pourra plus la valider.`}
        confirmLabel="Annuler la demande"
        danger
        loading={loading}
        error={cancelError}
        onCancel={() => setToCancel(null)}
        onConfirm={confirmCancel}
      />

      {/* Nouvelle demande */}
      <Drawer loading={loading} isOpen={open} onClose={() => setOpen(false)} title="Demande d'approvisionnement" description="Le stock ne sera modifié qu'après validation du patron." size="lg">
        <div className="space-y-5">
          <ProductSearch slug={slug} selectedIds={lineDraft.map((l) => l.productId)} onAdd={addProduct} currency={preference} />

          {lineDraft.length > 0 && (
            <div className="space-y-2">
              <Label>Articles sélectionnés ({lineDraft.length})</Label>
              <ul className="flex flex-col gap-2">
                {lineDraft.map((l, i) => (
                  <li key={l.productId} className="flex items-center gap-3 rounded-[20px] bg-gray-50 p-3 dark:bg-white/[0.03]">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-gray-900 dark:text-white">{l.designation}</p>
                      <p className={list.meta}>{l.code}</p>
                    </div>
                    <Input ariaLabel={`Quantité de ${l.designation}`} type="number" min="1" value={l.qte} onChange={(e) => updateQty(i, Number(e.target.value))} className="w-24 text-center" />
                    <button type="button" aria-label={`Retirer ${l.designation}`} onClick={() => removeLine(i)} className="flex h-11 w-11 items-center justify-center rounded-full text-gray-400 transition hover:bg-white hover:text-error-500 dark:hover:bg-white/[0.08]">
                      <TrashBinIcon className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <Label htmlFor="supply-description">Description (facultatif)</Label>
            <textarea
              id="supply-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Précisez le motif de la demande…"
              rows={3}
              className="w-full rounded-2xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 placeholder-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
            />
          </div>

          <button type="button" disabled={loading || !lineDraft.length} onClick={submit} className={cx(pillButton.primary, "w-full justify-center pl-5")}>
            {loading ? "Envoi…" : "Envoyer la demande"}
          </button>

          {message && (
            <div className="flex items-center gap-2 rounded-2xl bg-error-50 p-3 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
              <CloseLineIcon className="h-4 w-4 shrink-0" />
              {message}
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
}
