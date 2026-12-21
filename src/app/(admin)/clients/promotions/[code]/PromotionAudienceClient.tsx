"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";

import {
  archivePromotion,
  initiatePromotionRecharge,
  removePromotionFromAllCustomers,
  sendPromotionSmsToCustomers,
  verifyPromotionRecharge,
  type getPromotionAudience,
} from "@/actions/promotions.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Money from "@/components/common/Money";
import ActionMenu from "@/components/console/ActionMenu";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import MoneyFigure from "@/components/console/MoneyFigure";
import RadialStat from "@/components/console/RadialStat";
import StatCard from "@/components/console/StatCard";
import { Avatar, Breadcrumb, Empty, Panel, ProgressLine, StatusPill, cx, list, pillButton, rise, searchInput } from "@/components/console/ui";
import { Drawer } from "@/components/ui/drawer";
import { useCurrency } from "@/context/CurrencyContext";
import {
  AlertIcon,
  AngleLeftIcon,
  AngleRightIcon,
  BoxIcon,
  CalenderIcon,
  CheckCircleIcon,
  CloseLineIcon,
  DollarLineIcon,
  EnvelopeIcon,
  GroupIcon,
  LockIcon,
  PaperPlaneIcon,
  ShootingStarIcon,
  UserIcon,
} from "@/icons";
import type { PromotionInsights } from "@/lib/tenant/clients-insights";
import { isCurrency, matchesPreference } from "@/lib/utils/money";
import ConfirmActionDrawer from "../../ConfirmActionDrawer";

type Audience = NonNullable<Awaited<ReturnType<typeof getPromotionAudience>>>;
interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  matricule: string;
  commandes: number;
  ventes: number;
  chiffreAffaires: Array<{ currency: string; amount: number }>;
  derniereCommande: string;
  associated: boolean;
}
type LogLine = { name: string; phone: string; success: boolean; msg: string };

const DEFAULT_TEMPLATE = "Bonjour {{name}}, profitez de la promotion {{promotion}} avec le code {{code}} et une réduction de {{reduction}}%.";

const RECHARGE_STATUS: Record<string, { label: string; tone: "success" | "warning" | "error" }> = {
  PAID: { label: "Payée", tone: "success" },
  PENDING: { label: "En attente", tone: "warning" },
  FAILED: { label: "Échouée", tone: "error" },
};

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);

const roundBtn =
  "flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-brand-500 hover:text-white disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.06] dark:text-gray-300";

export default function PromotionAudienceClient({ initialData, insights, search }: { initialData: Audience; insights: PromotionInsights | null; search: string }) {
  const router = useRouter();
  const { preference } = useCurrency();
  const [pendingNav, startTransition] = useTransition();
  const { promotion } = initialData;
  const items = initialData.items as Client[];
  const [query, setQuery] = useState(search);

  // Recharge des crédits SMS (2 étapes : paiement puis vérification)
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [credits, setCredits] = useState(30);
  const [phone, setPhone] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [rechargeMessage, setRechargeMessage] = useState("");

  // Diffusion
  const [selected, setSelected] = useState<string[]>(initialData.targetedIds ?? []);
  const [sendOpen, setSendOpen] = useState(false);
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);
  const [report, setReport] = useState<{ totalRequested: number; sent: number; failed: number; skipped: number; results: LogLine[] } | null>(null);
  const [progress, setProgress] = useState<{ sent: number; failed: number; total: number; current: string; logs: LogLine[] } | null>(null);

  // Fiche client, confirmations, messages
  const [detail, setDetail] = useState<Client | null>(null);
  const [confirm, setConfirm] = useState<"remove" | "archive" | null>(null);
  const [confirmError, setConfirmError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = (page: number, q: string) => {
    const params = new URLSearchParams();
    if (q) params.set("search", q);
    if (page > 1) params.set("page", String(page));
    startTransition(() => router.push(`/clients/promotions/${encodeURIComponent(promotion.code)}${params.size ? `?${params.toString()}` : ""}`, { scroll: false }));
  };

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate(1, query.trim());
  };

  /* ---- recharge ---- */
  const openRecharge = () => {
    setStep(1);
    setRechargeMessage("");
    setRechargeOpen(true);
  };
  const initiate = async () => {
    setLoading(true);
    const result = await initiatePromotionRecharge({ promotionId: promotion.id, credits, phone });
    setLoading(false);
    setRechargeMessage(result.message);
    if (result.success) {
      setOrderNumber(result.data.orderNumber);
      setStep(2);
      router.refresh();
    }
  };
  const verify = async () => {
    setLoading(true);
    const result = await verifyPromotionRecharge(promotion.id, orderNumber);
    setLoading(false);
    setRechargeMessage(result.message);
    if (result.success) {
      setRechargeOpen(false);
      setMessage(result.message);
      router.refresh();
    }
  };

  /* ---- diffusion (un client à la fois, progression en direct) ---- */
  const send = async () => {
    if (!selected.length) return;
    setLoading(true);
    setReport(null);
    setProgress({ sent: 0, failed: 0, total: selected.length, current: "", logs: [] });
    setMessage("");

    let sent = 0;
    let failed = 0;
    const logs: LogLine[] = [];

    for (const customerId of selected) {
      const client = items.find((c) => c.id === customerId);
      const name = client?.name ?? "Client";
      const phoneDisplay = client?.phone ?? "—";
      setProgress((prev) => (prev ? { ...prev, current: name, sent, failed } : null));
      try {
        const result = await sendPromotionSmsToCustomers({ promotionId: promotion.id, customerIds: [customerId], message: template });
        if (result.success && result.data && result.data.sent > 0) {
          sent++;
          logs.push({ name, phone: phoneDisplay, success: true, msg: "Envoyé" });
        } else {
          failed++;
          logs.push({ name, phone: phoneDisplay, success: false, msg: result.message || "Échec" });
        }
      } catch {
        failed++;
        logs.push({ name, phone: phoneDisplay, success: false, msg: "Erreur réseau" });
      }
      setProgress((prev) => (prev ? { ...prev, sent, failed, logs: [...logs] } : null));
    }

    setLoading(false);
    setProgress(null);
    setReport({ totalRequested: selected.length, sent, failed, skipped: 0, results: logs });
    setSelected([]);
    setMessage(sent > 0 ? `${sent} SMS envoyé(s), ${failed} échec(s).` : "Aucun SMS envoyé.");
    router.refresh();
  };

  /* ---- confirmations ---- */
  const runConfirm = async () => {
    setLoading(true);
    setConfirmError("");
    if (confirm === "remove") {
      const result = await removePromotionFromAllCustomers(promotion.id);
      setLoading(false);
      if (!result.success) return setConfirmError(result.message);
      setConfirm(null);
      setMessage(result.message);
      router.refresh();
    } else if (confirm === "archive") {
      const result = await archivePromotion(promotion.id);
      setLoading(false);
      if (!result.success) return setConfirmError(result.message);
      setConfirm(null);
      router.push("/clients/promotions");
    }
  };

  const toggle = (id: string) => setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  const allSelected = selected.length > 0 && selected.length === initialData.selectionIds.length;
  const toggleAll = () => setSelected(allSelected ? [] : initialData.selectionIds);

  const noCredits = (promotion.credits ?? 0) <= 0;
  const tooFewCredits = !noCredits && selected.length > promotion.credits;
  const inactive = promotion.status !== "ACTIVE";
  const stats = promotion.smsStats ?? { sent: 0, failed: 0, skipped: 0 };
  const associated = initialData.metrics?.associatedClients ?? 0;
  const reachRate = initialData.total > 0 ? Math.round((associated / initialData.total) * 100) : 0;
  const usage = (initialData.metrics?.usage ?? []).filter((u) => matchesPreference(u.currency, preference));
  const series = (insights?.revenue ?? []).map((s) => ({ id: s.currency, label: `Ventes ${s.currency}`, data: s.data, currency: s.currency }));
  const chartHasData = series.some((s) => s.data.some((v) => v > 0));
  const recharges = [...(promotion.recharges ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const clientMenu = (c: Client) => (
    <ActionMenu
      label={`Actions pour ${c.name}`}
      items={[
        { label: "Voir la fiche", onClick: () => setDetail(c) },
        { label: selected.includes(c.id) ? "Retirer de la diffusion" : "Ajouter à la diffusion", onClick: () => toggle(c.id), hidden: c.associated },
      ]}
    />
  );

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* En-tête : fil d'Ariane, retour, identité, action primaire */}
      <div className="platform-rise -ml-2">
        <Breadcrumb items={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Clients", href: "/clients" }, { label: "Promotions", href: "/clients/promotions" }, { label: promotion.designation }]} />
      </div>
      <div className="platform-rise flex flex-wrap items-center gap-4">
        <Link
          href="/clients/promotions"
          aria-label="Retour aux promotions"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-gray-700 shadow-[0_1px_2px_rgba(16,43,80,0.08)] transition hover:-translate-x-0.5 dark:bg-white/[0.06] dark:text-gray-200 [&_svg]:h-5 [&_svg]:w-5"
        >
          <AngleLeftIcon />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-gray-500 dark:text-gray-400">Promotion {promotion.code}</p>
          <h1 className="truncate text-[28px] font-light leading-tight tracking-tight text-gray-900 dark:text-white sm:text-[36px]">{promotion.designation}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone={inactive ? "neutral" : "success"}>{inactive ? "Inactive" : "Active"}</StatusPill>
          <button type="button" onClick={() => setSendOpen(true)} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PaperPlaneIcon aria-hidden="true" />
            </span>
            {selected.length ? `Envoyer à ${selected.length} client${selected.length > 1 ? "s" : ""}` : "Diffuser la promotion"}
          </button>
          <ActionMenu
            label="Autres actions sur la promotion"
            items={[
              { label: "Recharger les crédits SMS", onClick: openRecharge },
              { label: "Retirer de tous les clients", onClick: () => { setConfirmError(""); setConfirm("remove"); } },
              { label: "Archiver la promotion", danger: true, onClick: () => { setConfirmError(""); setConfirm("archive"); } },
            ]}
          />
        </div>
      </div>

      {message && (
        <div role="status" className="platform-rise flex items-start justify-between gap-3 rounded-[20px] bg-brand-25 px-4 py-3 text-sm text-gray-700 dark:bg-white/[0.04] dark:text-gray-200">
          <span>{message}</span>
          <button type="button" aria-label="Fermer le message" onClick={() => setMessage("")} className="-my-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-white dark:hover:bg-white/10">
            <CloseLineIcon className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Carte héros + chiffres clés */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <section
          style={rise(1)}
          className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] lg:col-span-4"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/[0.06]" />
          <div className="relative flex h-full flex-col">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 [&_svg]:h-5 [&_svg]:w-5">
                <ShootingStarIcon />
              </span>
              <span className="rounded-xl border border-dashed border-white/40 px-3 py-1 font-mono text-sm">{promotion.code}</span>
            </div>
            <p className="num mt-6 text-[48px] font-light leading-none">−{promotion.reduction}%</p>
            <p className="mt-2 text-sm text-white/75">
              Dès {promotion.commandes} {plural(promotion.commandes, "vente", "ventes")} en {promotion.currency ?? "USD"}
            </p>
            {promotion.description && <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm text-white/80">{promotion.description}</p>}
            <div className="mt-auto pt-6">
              <div className="flex items-center justify-between rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                <div>
                  <p className="text-xs text-white/70">Crédits SMS restants</p>
                  <p className="num mt-1 text-[22px] font-light">{(promotion.credits ?? 0).toLocaleString("fr-FR")}</p>
                </div>
                <button type="button" onClick={openRecharge} className="inline-flex h-11 items-center rounded-full bg-white px-4 text-sm font-medium text-brand-600 transition hover:bg-white/90">
                  Recharger
                </button>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
          <StatCard index={2} icon={<GroupIcon />} label="Clients concernés" value={initialData.total.toLocaleString("fr-FR")} hint="Remplissent le seuil d'achats" />
          <StatCard index={3} icon={<CheckCircleIcon />} iconColor="success" label="Déjà associés" value={associated.toLocaleString("fr-FR")} hint="Ont reçu la promotion" />
          <StatCard index={4} icon={<EnvelopeIcon />} label="SMS confirmés" value={stats.sent.toLocaleString("fr-FR")} hint={stats.skipped ? `${stats.skipped} en attente de livraison` : undefined} />
          <StatCard index={5} icon={<AlertIcon />} iconColor="error" label="Échecs d'envoi" value={stats.failed.toLocaleString("fr-FR")} hint={stats.failed ? "Crédits rendus automatiquement" : undefined} />
        </div>
      </div>

      {/* Bento : utilisation par mois + jauge de diffusion */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel index={6} className="lg:col-span-8">
          {chartHasData && insights ? (
            <BarSeriesChart
              categories={insights.months}
              series={series}
              title={
                <>
                  <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Ventes avec cette promotion</h2>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">12 derniers mois · mois en cours en bleu</p>
                </>
              }
            />
          ) : (
            <>
              <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Ventes avec cette promotion</h2>
              <Empty icon={<BoxIcon />} title="Promotion pas encore utilisée" hint="Les ventes où un client présente ce code apparaîtront ici, mois par mois." />
            </>
          )}
        </Panel>

        <Panel index={7} className="lg:col-span-4" title="Diffusion" subtitle="Clients concernés qui ont déjà reçu la promotion.">
          {initialData.total === 0 ? (
            <Empty icon={<GroupIcon />} title="Aucun client concerné" hint="Aucun client n'atteint encore le seuil d'achats de cette promotion." />
          ) : (
            <div className="-mt-2 flex justify-center">
              <RadialStat percent={reachRate} label="déjà associés" gauge size={240} />
            </div>
          )}
          <div className="mt-2 space-y-2">
            {usage.length === 0 ? (
              <p className="rounded-2xl bg-gray-50 p-3 text-sm text-gray-500 dark:bg-white/[0.03] dark:text-gray-400">Aucune vente avec ce code pour le moment.</p>
            ) : (
              usage.map((u) => (
                <div key={u.currency} className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {u.orders} {plural(u.orders, "vente", "ventes")} en {u.currency}
                  </p>
                  <p className="num mt-1 text-[17px] text-gray-900 dark:text-white">
                    {isCurrency(u.currency) ? <Money amount={u.revenue} currency={u.currency} /> : u.revenue}
                  </p>
                  <p className={list.meta}>
                    dont {isCurrency(u.currency) ? <Money amount={u.discounts} currency={u.currency} /> : u.discounts} de réductions accordées
                  </p>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>

      {/* Audience : cartes à cocher */}
      <Panel
        index={8}
        title="Clients concernés"
        subtitle={`${initialData.total} ${plural(initialData.total, "client", "clients")}${search ? " correspondant à la recherche" : ""} · ${selected.length} ${plural(selected.length, "sélectionné", "sélectionnés")}`}
      >
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center">
          <form onSubmit={submitSearch} role="search" className="relative flex-1">
            <label htmlFor="audience-recherche" className="sr-only">
              Rechercher un client
            </label>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <input id="audience-recherche" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, téléphone ou matricule" className={searchInput} />
          </form>
          <button type="button" onClick={toggleAll} disabled={!initialData.selectionIds.length} className={cx(pillButton.ghost, "justify-center disabled:opacity-40")}>
            {allSelected ? "Tout désélectionner" : `Sélectionner les résultats (${initialData.selectionIds.length}/50 max.)`}
          </button>
        </div>

        {items.length === 0 ? (
          <Empty
            icon={<GroupIcon />}
            title={search ? "Aucun client ne correspond" : "Aucun client concerné"}
            hint={search ? "Essayez un autre nom, téléphone ou matricule." : "Aucun client ne remplit encore les critères de cette promotion (nombre de produits achetés)."}
            action={
              search ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    navigate(1, "");
                  }}
                  className="text-sm text-brand-600 hover:underline dark:text-brand-300"
                >
                  Effacer la recherche
                </button>
              ) : undefined
            }
          />
        ) : (
          <ul className={cx(list.grid, pendingNav && "opacity-60")}>
            {items.map((c) => {
              const checked = selected.includes(c.id);
              const idle = daysSince(c.derniereCommande);
              return (
                <li key={c.id} className={cx(list.card, "hover:z-20 focus-within:z-20", checked && "bg-brand-25 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/10 dark:ring-brand-400/30")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <label className="relative z-10 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-white dark:hover:bg-white/10">
                        <span className="sr-only">{c.associated ? `${c.name} a déjà reçu la promotion` : `Sélectionner ${c.name}`}</span>
                        <input type="checkbox" checked={checked} disabled={c.associated} onChange={() => toggle(c.id)} className="size-5 accent-brand-500" />
                      </label>
                      <Avatar name={c.name} seed={c.id} />
                      <div className="min-w-0">
                        <button type="button" onClick={() => setDetail(c)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                          {c.name}
                        </button>
                        <p className={list.sub}>
                          {c.commandes} {plural(c.commandes, "produit acheté", "produits achetés")} · {c.ventes} {plural(c.ventes, "vente", "ventes")}
                        </p>
                      </div>
                    </div>
                    <div className="relative z-10 -mr-1 -mt-1">{clientMenu(c)}</div>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div className={list.amount}>
                      <MoneyFigure lines={c.chiffreAffaires ?? []} emptyLabel="—" secondaryClassName="text-sm" />
                    </div>
                    <StatusPill tone={c.associated ? "brand" : "success"}>{c.associated ? "Déjà associé" : "Éligible"}</StatusPill>
                  </div>
                  <p className={cx(list.meta, "mt-2")}>
                    Dernier achat le {fmtDate(c.derniereCommande)}
                    {idle > 30 && <span className="text-warning-700 dark:text-warning-400"> · inactif depuis {idle} jours</span>}
                  </p>
                </li>
              );
            })}
          </ul>
        )}

        {initialData.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Page {initialData.page} sur {initialData.totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={initialData.page <= 1 || pendingNav} onClick={() => navigate(initialData.page - 1, search)} aria-label="Page précédente" className={roundBtn}>
                <AngleLeftIcon aria-hidden="true" className="h-4 w-4" />
              </button>
              <button type="button" disabled={initialData.page >= initialData.totalPages || pendingNav} onClick={() => navigate(initialData.page + 1, search)} aria-label="Page suivante" className={roundBtn}>
                <AngleRightIcon aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </Panel>

      {/* Historique des recharges */}
      <Panel index={9} title="Recharges de crédits SMS" subtitle="30 crédits coûtent 2 USD, ajoutés après vérification FlexPay.">
        {recharges.length === 0 ? (
          <Empty
            icon={<DollarLineIcon />}
            title="Aucune recharge"
            hint="Rechargez des crédits pour pouvoir envoyer la promotion par SMS (1 crédit par client)."
            action={
              <button type="button" onClick={openRecharge} className={cx(pillButton.primary, "pl-5")}>
                Recharger
              </button>
            }
          />
        ) : (
          <ul className={list.grid}>
            {recharges.map((r) => {
              const st = RECHARGE_STATUS[r.status] ?? { label: r.status, tone: "warning" as const };
              return (
                <li key={r.orderNumber} className={list.card}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-400/15 dark:text-brand-300 [&_svg]:h-5 [&_svg]:w-5">
                      <EnvelopeIcon />
                    </span>
                    <div className="min-w-0">
                      <p className={list.title}>
                        {r.credits.toLocaleString("fr-FR")} {plural(r.credits, "crédit", "crédits")}
                      </p>
                      <p className={cx(list.sub, "font-mono")}>{r.orderNumber}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <p className={list.amount}>
                      <Money amount={r.amount} currency="USD" />
                    </p>
                    <StatusPill tone={st.tone}>{st.label}</StatusPill>
                  </div>
                  <p className={cx(list.meta, "mt-2")}>{fmtDate(r.createdAt)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {/* ── Drawer : fiche client ── */}
      <Drawer isOpen={detail !== null} onClose={() => setDetail(null)} title={detail?.name ?? "Client"} description={detail ? (detail.associated ? "A déjà reçu cette promotion" : "Éligible à cette promotion") : undefined}>
        {detail && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={detail.name} seed={detail.id} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-lg text-gray-900 dark:text-white">{detail.name}</p>
                <StatusPill tone={detail.associated ? "brand" : "success"}>{detail.associated ? "Déjà associé" : "Éligible"}</StatusPill>
              </div>
            </div>
            <ul className="grid grid-cols-1 gap-2">
              {[
                { icon: <UserIcon />, label: "Téléphone", value: detail.phone || "—" },
                { icon: <EnvelopeIcon />, label: "Email", value: detail.email || "—" },
                { icon: <LockIcon />, label: "Matricule", value: detail.matricule || "—", mono: true },
                { icon: <CalenderIcon />, label: "Dernier achat", value: fmtDate(detail.derniereCommande) },
              ].map((r) => (
                <li key={r.label} className="flex items-center gap-3 rounded-2xl bg-gray-50 px-3 py-2.5 dark:bg-white/[0.03]">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-500 dark:bg-white/10 dark:text-gray-300 [&_svg]:h-4 [&_svg]:w-4">{r.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500 dark:text-gray-400">{r.label}</p>
                    <p className={cx("truncate text-sm text-gray-900 dark:text-white", r.mono && "font-mono text-[13px]")}>{r.value}</p>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                <dt className="text-xs text-gray-500 dark:text-gray-400">Produits achetés</dt>
                <dd className="num mt-1 text-[22px] font-light text-gray-900 dark:text-white">{detail.commandes}</dd>
              </div>
              <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                <dt className="text-xs text-gray-500 dark:text-gray-400">Ventes</dt>
                <dd className="num mt-1 text-[22px] font-light text-gray-900 dark:text-white">{detail.ventes}</dd>
              </div>
            </dl>
            <div className="rounded-[20px] bg-brand-25 p-4 dark:bg-white/[0.04]">
              <p className="text-xs text-gray-500 dark:text-gray-400">Total des achats</p>
              <div className="num mt-1 text-[28px] font-light text-gray-900 dark:text-white">
                <MoneyFigure lines={detail.chiffreAffaires ?? []} emptyLabel="—" />
              </div>
            </div>
            {!detail.associated && (
              <button
                type="button"
                onClick={() => {
                  toggle(detail.id);
                  setDetail(null);
                }}
                className={cx(pillButton.primary, "w-full justify-center pl-5")}
              >
                {selected.includes(detail.id) ? "Retirer de la diffusion" : "Ajouter à la diffusion"}
              </button>
            )}
          </div>
        )}
      </Drawer>

      {/* ── Drawer : diffusion par SMS ── */}
      <Drawer loading={loading} isOpen={sendOpen} onClose={() => setSendOpen(false)} title="Diffuser la promotion" description="Un SMS personnalisé par client sélectionné, 1 crédit par client.">
        <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
              <dt className="text-xs text-gray-500 dark:text-gray-400">Clients sélectionnés</dt>
              <dd className="num mt-1 text-[22px] font-light text-gray-900 dark:text-white">{selected.length}</dd>
            </div>
            <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
              <dt className="text-xs text-gray-500 dark:text-gray-400">Crédits SMS restants</dt>
              <dd className="num mt-1 text-[22px] font-light text-gray-900 dark:text-white">{promotion.credits ?? 0}</dd>
            </div>
          </dl>

          {!selected.length && !progress && !report && (
            <p className="rounded-2xl bg-gray-50 p-3 text-sm text-gray-600 dark:bg-white/[0.03] dark:text-gray-300">
              Cochez d&apos;abord les clients éligibles dans la liste « Clients concernés », puis revenez ici pour envoyer le message.
            </p>
          )}
          {inactive && (
            <p role="alert" className="rounded-2xl bg-warning-50 p-3 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
              Cette promotion est inactive : réactivez-la depuis la page Promotions pour pouvoir l&apos;envoyer.
            </p>
          )}
          {noCredits && (
            <p role="alert" className="rounded-2xl bg-error-50 p-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">
              Crédits insuffisants : cette promotion n&apos;a plus de crédits SMS. Rechargez pour pouvoir envoyer le message (1 crédit par client).
            </p>
          )}
          {tooFewCredits && (
            <p role="alert" className="rounded-2xl bg-error-50 p-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-400">
              Crédits insuffisants : {selected.length} client(s) sélectionné(s) pour {promotion.credits} crédit(s). Retirez des clients ou rechargez.
            </p>
          )}

          <div>
            <Label htmlFor="promo-sms">Message SMS</Label>
            <textarea
              id="promo-sms"
              rows={4}
              value={template}
              onChange={(event) => setTemplate(event.target.value)}
              className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none focus:border-brand-400 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Variables disponibles : {"{{name}}"} (nom du client), {"{{promotion}}"} (nom de la promotion), {"{{code}}"} (code), {"{{reduction}}"} (pourcentage de réduction).
            </p>
          </div>

          {progress && (
            <div role="status" className="rounded-2xl bg-brand-25 p-4 dark:bg-white/[0.04]">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-gray-900 dark:text-white">
                  Envoi en cours : {progress.sent}/{progress.total}
                </span>
                <span className="truncate text-brand-600 dark:text-brand-300">{progress.current}</span>
              </div>
              <ProgressLine percent={((progress.sent + progress.failed) / progress.total) * 100} />
              <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto text-xs">
                {progress.logs.map((log, i) => (
                  <li key={i} className="flex flex-wrap gap-x-2">
                    <span className={log.success ? "text-success-600" : "text-error-500"}>{log.success ? "Envoyé" : "Échec"}</span>
                    <span className="text-gray-700 dark:text-gray-300">{log.name}</span>
                    <span className="text-gray-500">— {log.msg}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report && (
            <div className="rounded-2xl bg-gray-50 p-4 text-sm dark:bg-white/[0.03]">
              <p className="text-gray-900 dark:text-white">{report.totalRequested} client(s) sélectionné(s)</p>
              <p className="mt-1 text-gray-600 dark:text-gray-300">
                {report.sent} SMS confirmé(s), {report.failed} échec(s), {report.skipped} déjà associé(s).
              </p>
              <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
                {report.results.map((log, i) => (
                  <li key={i} className="flex flex-wrap gap-x-2">
                    <span className={log.success ? "text-success-600" : "text-error-500"}>{log.success ? "Envoyé" : "Échec"}</span>
                    <span className="text-gray-700 dark:text-gray-300">{log.name}</span>
                    <span className="text-gray-500">— {log.msg}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setSendOpen(false)} disabled={loading} className={cx(pillButton.ghost, "justify-center")}>
              Fermer
            </button>
            {noCredits && (
              <button type="button" onClick={() => { setSendOpen(false); openRecharge(); }} className={cx(pillButton.ghost, "justify-center")}>
                Recharger
              </button>
            )}
            <button type="button" disabled={loading || !selected.length || inactive || noCredits || tooFewCredits} onClick={send} className={cx(pillButton.primary, "justify-center")}>
              <span className={pillButton.primaryIcon}>
                <PaperPlaneIcon aria-hidden="true" />
              </span>
              {loading ? "Envoi en cours…" : `Envoyer à ${selected.length} client(s)`}
            </button>
          </div>
        </div>
      </Drawer>

      {/* ── Drawer : recharge des crédits (2 étapes) ── */}
      <Drawer loading={loading} isOpen={rechargeOpen} onClose={() => setRechargeOpen(false)} title="Recharger les crédits SMS" description="30 crédits coûtent 2 USD. Les crédits sont ajoutés après vérification FlexPay.">
        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
              <span>Étape {step} sur 2</span>
              <span className="num">{step * 50}%</span>
            </div>
            <div className="mt-2">
              <ProgressLine percent={step * 50} />
            </div>
            <h3 className="mt-4 text-[17px] font-normal text-gray-900 dark:text-white">{step === 1 ? "Choisir et payer" : "Vérifier le paiement"}</h3>
            <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
              {step === 1 ? "Indiquez le nombre de messages et le numéro Mobile Money qui paie." : "Validez le paiement sur votre téléphone, puis vérifiez-le ici."}
            </p>
          </div>
          {step === 1 ? (
            <>
              <div>
                <Label htmlFor="recharge-credits">Nombre de messages</Label>
                <Input id="recharge-credits" type="number" min="30" step={30} value={credits} onChange={(event) => setCredits(Number(event.target.value))} />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Montant : <Money amount={(credits / 30) * 2} currency="USD" /> (par paquets de 30 messages)
                </p>
              </div>
              <div>
                <Label htmlFor="recharge-phone">Numéro Mobile Money</Label>
                <Input id="recharge-phone" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
              </div>
              <button type="button" disabled={loading || credits < 30 || credits % 30 !== 0} onClick={initiate} className={cx(pillButton.primary, "w-full justify-center pl-5")}>
                Initier le paiement
              </button>
            </>
          ) : (
            <>
              <p className="rounded-2xl bg-gray-50 p-4 text-sm dark:bg-white/[0.03]">
                Numéro de commande : <span className="font-mono text-gray-900 dark:text-white">{orderNumber}</span>
              </p>
              <button type="button" disabled={loading} onClick={verify} className={cx(pillButton.primary, "w-full justify-center pl-5")}>
                Vérifier le paiement
              </button>
            </>
          )}
          {rechargeMessage && <p className="text-sm text-gray-700 dark:text-gray-300">{rechargeMessage}</p>}
        </div>
      </Drawer>

      <ConfirmActionDrawer
        isOpen={confirm !== null}
        title={confirm === "archive" ? "Archiver la promotion" : "Retirer la promotion de tous les clients"}
        description={
          confirm === "archive"
            ? `La promotion ${promotion.designation} sera archivée et retirée de tous les clients qui en bénéficient. Cette action ne peut pas être annulée.`
            : `Tous les clients associés à ${promotion.designation} perdront cette promotion. Ils redeviendront éligibles à un nouvel envoi.`
        }
        confirmLabel={confirm === "archive" ? "Archiver" : "Retirer de tous"}
        pendingLabel={confirm === "archive" ? "Archivage…" : "Retrait…"}
        error={confirmError}
        loading={loading}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </div>
  );
}
