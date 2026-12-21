"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Money from "@/components/common/Money";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, ProgressLine, StatusPill, cx, pillButton, rise, type Tone } from "@/components/console/ui";
import { AlertIcon, BoltIcon, CheckCircleIcon, DollarLineIcon, DownloadIcon, PencilIcon, PieChartIcon, PlusIcon, TaskIcon } from "@/icons";
import { exportDossierFinancement } from "@/actions/exports.actions";
import type { CreditDossier, RatioResult, Severity } from "@/lib/credit/analysis";
import { isHouseholdFilled, type HouseholdData } from "@/lib/credit/household";
import { GuaranteesDrawer, HouseholdDrawer } from "./FinancementDrawers";
import LoanSimulator from "./LoanSimulator";

/* ── Libellés et formats ─────────────────────────────────────────────────── */

const CATEGORY_LABEL: Record<string, string> = {
  RENT: "Loyer", SALARY: "Salaires", UTILITIES: "Eau, électricité et internet", TRANSPORT: "Transport", TAX: "Taxes", OTHER: "Autres charges",
};
const STATUS_TONE: Record<CreditDossier["summary"]["status"], { tone: Tone; label: string }> = {
  COMPLET: { tone: "success", label: "Dossier complet" },
  PROVISOIRE: { tone: "warning", label: "Dossier provisoire" },
  INSUFFISANT: { tone: "error", label: "Dossier insuffisant" },
};
const VERDICT: Record<RatioResult["verdict"], { tone: Tone; label: string }> = {
  bon: { tone: "success", label: "Bon" }, limite: { tone: "warning", label: "Limite" }, faible: { tone: "error", label: "Faible" }, indéfini: { tone: "neutral", label: "Indéfini" },
};
const SEVERITY: Record<Severity, Tone> = { info: "info", warning: "warning", critical: "error" };
const SEVERITY_LABEL: Record<Severity, string> = { info: "Info", warning: "À surveiller", critical: "Important" };
const COMPARATOR: Record<RatioResult["comparator"], string> = { ">": "supérieur à", ">=": "au moins", "<=": "au plus" };
const AUTO_KINDS = ["IMMOBILISATION", "STOCK", "LIQUIDITES"];

const pct = (v: number | null, digits = 1) => (v === null ? "—" : `${(v * 100).toFixed(digits).replace(".", ",")} %`);
const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" });
};

const ghostBtn =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm text-gray-700 ring-1 ring-gray-200/70 transition hover:bg-gray-50 disabled:opacity-40 dark:bg-white/[0.05] dark:text-gray-200 dark:ring-white/10";

interface Props {
  dossier: CreditDossier;
  household: HouseholdData;
  /** Export PDF : plans Business et Premium seulement. */
  canExport: boolean;
  anneeId: string | null;
  /** Vue « Mes demandes » (rendue côté serveur). */
  demandes?: React.ReactNode;
}

export default function FinancementClient({ dossier, household, canExport, anneeId, demandes }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const vue = sp.get("vue") === "simulation" ? "simulation" : sp.get("vue") === "demandes" ? "demandes" : "dossier";
  const goVue = (v: string | null) => {
    const q = new URLSearchParams(sp.toString());
    if (v) q.set("vue", v); else q.delete("vue");
    const qs = q.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };
  const cur = dossier.currency;
  const s = dossier.summary;
  const t = dossier.results.table;
  const hh = dossier.household;
  const [hhOpen, setHhOpen] = useState(false);
  const [gOpen, setGOpen] = useState(false);
  const [rateInput, setRateInput] = useState(String(dossier.usdCdfRate));
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");

  const M = (v: number | null | undefined) => (v === null || v === undefined ? <span className="text-gray-400">Non calculable</span> : <Money amount={v} currency={cur} />);
  const householdFilled = isHouseholdFilled(household);

  const applyRate = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(rateInput.replace(",", "."));
    if (Number.isFinite(n) && n >= 100 && n <= 100000) { const q = new URLSearchParams(sp.toString()); q.set("rate", String(Math.round(n * 100) / 100)); router.push(`/financement?${q.toString()}`); }
    else setRateInput(String(dossier.usdCdfRate));
  };

  const exportPdf = async () => {
    if (!anneeId) return;
    setPdfLoading(true);
    setPdfError("");
    try {
      const r = await exportDossierFinancement(anneeId, { usdCdfRate: dossier.usdCdfRate, currency: cur });
      if (!r.success) return setPdfError(r.message);
      const url = URL.createObjectURL(new Blob([new Uint8Array(r.data.buffer)], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = r.data.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setPdfError("Le dossier PDF n'a pas pu être généré. Réessayez dans un instant.");
    } finally {
      setPdfLoading(false);
    }
  };

  /* ── Ce qui manque, avec une action pour chaque manque ── */
  const monthsLeft = Math.max(0, dossier.params.minMonthsHistory - dossier.results.revenue.monthsAvailable);
  const gaps = dossier.dataQuality.missing
    .filter((m) => m.severity === "critical" || s.status !== "COMPLET")
    .map((m) => {
      if (m.field === "Historique de ventes")
        return { ...m, action: <span className="text-sm text-white/80">{`Continuez d'enregistrer vos ventes : encore ${monthsLeft} mois.`}</span> };
      if (m.field.startsWith("Coût d'achat"))
        return { ...m, action: <Link href="/products" className="inline-flex min-h-11 items-center text-sm text-white underline underline-offset-4">Ajouter les prix d&apos;achat</Link> };
      if (m.field === "Dépenses du ménage")
        return { ...m, action: <button type="button" onClick={() => setHhOpen(true)} className="inline-flex min-h-11 items-center text-sm text-white underline underline-offset-4">Renseigner le ménage</button> };
      return { ...m, action: null };
    });

  const showAmount = s.status === "COMPLET" && s.recommendedAmount !== null && s.recommendedAmount > 0;
  const constraintText: Record<string, string> = {
    CAPACITE: "Ce montant est limité par votre capacité de remboursement : l'échéance ne doit pas dépasser la moitié de votre revenu disponible.",
    GARANTIES: "Ce montant est limité par vos garanties : leur valeur retenue doit couvrir 150 % du crédit.",
    BESOIN: "Ce montant correspond au besoin que vous avez déclaré.",
    AUCUNE: "",
  };

  /* ── Formation du résultat ── */
  const rev = t.revenue;
  const ofRev = (v: number | null) => (v === null || !(rev > 0) ? "—" : pct(v / rev));
  const steps: Array<{ label: string; sign: string; value: number | null; note?: string; strong?: boolean }> = [
    { label: "Chiffre d'affaires mensuel retenu", sign: "", value: rev, strong: true },
    { label: "Coût d'achat des marchandises vendues (CMV)", sign: "−", value: t.cmv, note: dossier.results.cmv.note },
    { label: "Marge brute", sign: "=", value: t.grossMargin, strong: true },
    { label: "Charges de l'activité", sign: "−", value: t.charges },
    { label: "Revenu net d'exploitation", sign: "=", value: t.netOperatingIncome, strong: true },
    { label: `Dépenses du ménage (+ ${pct(dossier.params.householdUnforeseenRate, 0)} d'imprévus)`, sign: "−", value: hh.declared ? hh.total : null, note: hh.declared ? undefined : "Non renseignées" },
    { label: "Autres revenus du foyer", sign: "+", value: hh.otherIncome },
    { label: "Revenu disponible", sign: "=", value: hh.capacity.disposableIncome, strong: true },
    { label: `Capacité de remboursement mensuelle (× ${pct(dossier.params.capacityRate, 0)})`, sign: "×", value: hh.capacity.capacity, strong: true, note: hh.capacity.provisional ? "Provisoire" : undefined },
  ];

  const monthly = dossier.results.revenue.monthly;
  const chartSeries = useMemo(() => [{ id: cur, label: `Ventes (${cur})`, data: monthly.map((m) => m.revenue), currency: cur }], [monthly, cur]);

  const b = dossier.balance;
  const balanceActif: Array<[string, number]> = [
    ["Liquidités", b.cash], ["Créances à encaisser", b.receivables], [b.stockValuationMixed ? "Stock (valorisation mixte)" : b.stockValuedAtSalePrice ? "Stock (au prix de vente)" : "Stock (au coût d'achat)", b.stock], ["Immobilisations (valeur nette)", b.fixedAssets],
  ];
  const balancePassif: Array<[string, number]> = [["Dettes à court terme", b.shortTermDebts], ["Dettes à long terme", b.longTermDebts], ["Fonds propres", b.equity]];

  return (
    <div className="space-y-5">
      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Bilan" }, { label: "Financement" }]}
        title="Dossier de financement"
        subtitle="Calculé avec la méthode des microfinances, à partir de vos ventes réelles."
        actions={
          <>
            <form onSubmit={applyRate} className="flex items-center gap-2 rounded-full bg-white py-1 pl-4 pr-1 ring-1 ring-gray-200/70 dark:bg-white/[0.05] dark:ring-white/10">
              <label htmlFor="usd-rate" className="whitespace-nowrap text-sm text-gray-600 dark:text-gray-300">1 USD =</label>
              <input id="usd-rate" inputMode="decimal" value={rateInput} onChange={(e) => setRateInput(e.target.value)} className="num h-9 w-20 rounded-full border-0 bg-gray-50 px-3 text-right text-sm outline-none focus:ring-2 focus:ring-brand-400 dark:bg-white/10 dark:text-white" />
              <span className="text-sm text-gray-600 dark:text-gray-300">CDF</span>
              <button type="submit" className="h-9 rounded-full bg-brand-500 px-4 text-sm text-white transition hover:bg-brand-600">Appliquer</button>
            </form>
            <button type="button" onClick={() => goVue("simulation")} className={ghostBtn}>Simulation</button>
            <button type="button" onClick={() => goVue("demandes")} className={ghostBtn}>Mes demandes</button>
            {canExport ? (
              <button type="button" onClick={exportPdf} disabled={pdfLoading || !anneeId} className={pillButton.primary}>
                <span className={pillButton.primaryIcon}><DownloadIcon aria-hidden="true" /></span>
                {pdfLoading ? "Génération…" : "Dossier PDF"}
              </button>
            ) : (
              <Link href="/annees" className={ghostBtn}>Dossier PDF : plan Business</Link>
            )}
          </>
        }
      />
      {vue === "simulation" ? (
        <>
      <div className="space-y-5">
      <button type="button" onClick={() => goVue(null)} className={ghostBtn}>← Retour au dossier</button>
      {/* Garanties */}
      <Panel
        index={12}
        title="Garanties que vous pouvez proposer"
        subtitle={`Valeur retenue = valeur moins la décote. Le crédit doit être couvert à ${pct(dossier.params.collateralCoverage, 0)}.`}
        action={<button type="button" onClick={() => setGOpen(true)} className={cx(ghostBtn, "h-10 px-4")}><PlusIcon aria-hidden="true" className="h-4 w-4" />Déclarer</button>}
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {dossier.guarantees.items.length === 0 ? (
              <Empty
                icon={<CheckCircleIcon aria-hidden="true" />}
                title="Aucune garantie pour l'instant"
                hint="Vos immobilisations, votre stock et vos liquidités comptent automatiquement. Vous pouvez aussi déclarer des biens, un immeuble ou un co-débiteur."
                action={<button type="button" onClick={() => setGOpen(true)} className={pillButton.primary}><span className={pillButton.primaryIcon}><PlusIcon aria-hidden="true" /></span>Déclarer des garanties</button>}
              />
            ) : (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {dossier.guarantees.items.map((g, i) => (
                  <li key={`${g.kind}-${i}`} className="flex flex-col gap-1.5 rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate text-[15px] text-gray-900 dark:text-white">{g.label}</p>
                      <StatusPill tone={g.mobilizable ? "brand" : "neutral"} dot={false}>{AUTO_KINDS.includes(g.kind) ? "Vos données" : "Déclarée"}</StatusPill>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{`Valeur ${Math.round(g.baseValue).toLocaleString("fr-FR")} ${cur} · décote ${pct(1 - g.factor, 0)}`}</p>
                    <p className="num text-xl font-light text-gray-900 dark:text-white"><Money amount={g.value} currency={cur} /></p>
                    {g.note && <p className="text-xs text-gray-500 dark:text-gray-400">{g.note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex flex-col gap-3 rounded-[20px] bg-brand-25 p-5 dark:bg-white/[0.04] lg:col-span-4">
            <p className="text-sm text-gray-600 dark:text-gray-300">Total retenu</p>
            <p className="num text-3xl font-light text-gray-900 dark:text-white"><Money amount={dossier.guarantees.total} currency={cur} /></p>
            {showAmount ? (
              <>
                <p className="text-sm text-gray-600 dark:text-gray-300">{`Couverture du montant recommandé : ${pct(dossier.guarantees.coverage, 0)} (exigé : ${pct(dossier.params.collateralCoverage, 0)})`}</p>
                <ProgressLine percent={Math.min(100, ((dossier.guarantees.coverage ?? 0) / dossier.params.collateralCoverage) * 100)} tone={(dossier.guarantees.coverage ?? 0) >= dossier.params.collateralCoverage ? "success" : "warning"} />
              </>
            ) : (
              <p className="text-sm text-gray-600 dark:text-gray-300">{`Ces garanties permettraient de couvrir un crédit d'environ ${Math.round(dossier.recommendation.byGuarantees).toLocaleString("fr-FR")} ${cur}.`}</p>
            )}
          </div>
        </div>
      </Panel>

      <LoanSimulator dossier={dossier} />

      {/* Signaux et qualité des données */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel index={14} title="Signaux" subtitle="Ce qu'une institution remarquerait en lisant vos chiffres.">
          <ul className="flex flex-col gap-2">
            {dossier.signals.map((sg) => (
              <li key={sg.code} className="flex items-start gap-3 rounded-2xl bg-gray-50 p-3.5 dark:bg-white/[0.03]">
                <StatusPill tone={SEVERITY[sg.severity]}>{SEVERITY_LABEL[sg.severity]}</StatusPill>
                <p className="min-w-0 text-sm text-gray-700 dark:text-gray-200">{sg.message}</p>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel index={15} title="Qualité des données" subtitle="Ce qui rend le dossier plus fiable.">
          {dossier.dataQuality.missing.length === 0 ? (
            <Empty icon={<CheckCircleIcon aria-hidden="true" />} title="Aucune donnée manquante" hint="Tous les éléments nécessaires au calcul sont présents." />
          ) : (
            <ul className="flex flex-col gap-2">
              {dossier.dataQuality.missing.map((m) => (
                <li key={m.field} className="rounded-2xl bg-gray-50 p-3.5 dark:bg-white/[0.03]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-gray-900 dark:text-white">{m.field}</p>
                    <StatusPill tone={SEVERITY[m.severity]}>{SEVERITY_LABEL[m.severity]}</StatusPill>
                  </div>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{m.impact}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      </div>
        </>
      ) : vue === "demandes" ? (
        <>
      <div className="space-y-5">
      <button type="button" onClick={() => goVue(null)} className={ghostBtn}>← Retour au dossier</button>
        {demandes}
      </div>
        </>
      ) : (
        <>
      {pdfError && <p role="alert" className="rounded-2xl bg-error-50 p-3 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">{pdfError}</p>}
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {`Analyse en ${cur}. Les montants saisis dans l'autre devise sont convertis au taux de ${dossier.usdCdfRate.toLocaleString("fr-FR")} CDF pour 1 USD. Le sélecteur de devise en haut de page choisit la monnaie d'analyse (« Toutes » = USD).`}
      </p>

      {/* Carte héros */}
      <section style={rise(1)} className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] sm:p-8">
        <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-24 h-64 w-64 rounded-full bg-white/5" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone={STATUS_TONE[s.status].tone}>{STATUS_TONE[s.status].label}</StatusPill>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs">{`1 USD = ${dossier.usdCdfRate.toLocaleString("fr-FR")} CDF`}</span>
          </div>
          {showAmount ? (
            <>
              <p className="mt-5 text-base text-white/80">Vous pouvez demander jusqu&apos;à</p>
              <p className="num mt-1 text-[40px] font-light leading-none sm:text-[56px]"><Money amount={s.recommendedAmount ?? 0} currency={cur} /></p>
              <p className="mt-4 text-base text-white/90">
                {`sur ${s.durationMonths} mois, à ${pct(dossier.simulation?.monthlyRate ?? dossier.params.loan.monthlyRate)} par mois, échéance de `}
                <span className="num"><Money amount={s.installment ?? 0} currency={cur} /></span>
              </p>
              {constraintText[s.limitingConstraint] && <p className="mt-3 max-w-2xl text-sm text-white/80">{constraintText[s.limitingConstraint]}</p>}
              <p className="mt-3 max-w-2xl text-sm text-white/80">{`Raison du statut : toutes les informations nécessaires sont présentes.`}</p>
            </>
          ) : (
            <>
              <p className="mt-5 text-base text-white/80">Montant que vous pouvez demander</p>
              <p className="mt-1 text-2xl font-light sm:text-3xl">{s.status === "INSUFFISANT" ? "Pas encore calculable" : s.status === "PROVISOIRE" ? "À confirmer" : "Aucun montant pour l'instant"}</p>
              <p className="mt-3 max-w-2xl text-sm text-white/80">
                {s.status === "INSUFFISANT"
                  ? "Aucun montant n'est proposé tant que l'historique de ventes est insuffisant : rien n'est inventé."
                  : s.status === "PROVISOIRE"
                    ? "Aucun montant n'est affiché tant que les informations ci-dessous manquent : il serait trompeur."
                    : dossier.recommendation.reason}
              </p>
            </>
          )}
          {gaps.length > 0 && (
            <ul className="mt-6 grid gap-2 md:grid-cols-2">
              {gaps.map((g) => (
                <li key={g.field} className="flex flex-col gap-1 rounded-2xl bg-white/10 p-4">
                  <span className="flex items-center gap-2 text-sm text-white"><AlertIcon aria-hidden="true" className="h-4 w-4 shrink-0" />{g.field}</span>
                  <span className="text-xs text-white/75">{g.impact}</span>
                  {g.action && <span className="mt-1">{g.action}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Chiffres clés */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={2} icon={<DollarLineIcon aria-hidden="true" />} label="CA mensuel retenu" value={<Money amount={dossier.results.revenue.retained} currency={cur} />} hint={dossier.results.revenue.sufficient ? undefined : "Historique insuffisant"} />
        <StatCard index={3} icon={<PieChartIcon aria-hidden="true" />} label="Marge brute" value={M(t.grossMargin)} hint={t.grossMargin !== null && rev > 0 ? `${pct(t.grossMargin / rev)} du CA` : undefined} />
        <StatCard index={4} icon={<TaskIcon aria-hidden="true" />} label="Revenu disponible" value={M(hh.capacity.disposableIncome)} />
        <StatCard index={5} icon={<BoltIcon aria-hidden="true" />} iconColor="success" label="Capacité de remboursement" value={M(hh.capacity.capacity)} hint={hh.capacity.capacity !== null ? "par mois" : undefined} />
      </div>

      {/* Formation du résultat et ventes */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7" index={6} title="Formation du résultat" subtitle="Chaque ligne en montant mensuel et en part du chiffre d'affaires.">
          <ul className="flex flex-col gap-2">
            {steps.map((st) => (
              <li key={st.label} className={cx("flex items-center justify-between gap-3 rounded-2xl p-3.5", st.strong ? "bg-brand-25 dark:bg-white/[0.06]" : "bg-gray-50 dark:bg-white/[0.03]")}>
                <div className="flex min-w-0 items-center gap-3">
                  <span aria-hidden="true" className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm", st.strong ? "bg-brand-500 text-white" : "bg-white text-gray-500 dark:bg-white/10 dark:text-gray-300")}>{st.sign || "·"}</span>
                  <div className="min-w-0">
                    <p className={cx("text-sm text-gray-900 dark:text-white", st.strong && "font-medium")}>{st.label}</p>
                    {st.note && <p className="line-clamp-2 text-xs text-gray-500 dark:text-gray-400">{st.note}</p>}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="num text-[15px] text-gray-900 dark:text-white">{M(st.value)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{ofRev(st.value)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel className="lg:col-span-5" index={7} title="Ventes mensuelles retenues" subtitle={`Les ${monthly.length} derniers mois complets, en ${cur}.`}>
          {monthly.length === 0 ? (
            <Empty icon={<PieChartIcon aria-hidden="true" />} title="Aucune vente sur les mois complets" hint="Dès que vous enregistrez des ventes, elles apparaissent ici mois par mois." />
          ) : (
            <>
              <BarSeriesChart categories={monthly.map((m) => monthLabel(m.month))} series={chartSeries} height={250} />
              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">{dossier.results.revenue.method}.</p>
            </>
          )}
        </Panel>
      </div>

      {/* Charges et ménage */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel index={8} title="Charges de l'activité" subtitle="Moyenne mensuelle des dépenses approuvées, hors achats de marchandises.">
          {dossier.charges.byCategory.length === 0 ? (
            <Empty icon={<TaskIcon aria-hidden="true" />} title="Aucune charge approuvée sur la période" hint="Les dépenses saisies par vos vendeurs et approuvées par vous apparaissent ici." />
          ) : (
            <ul className="flex flex-col gap-3">
              {dossier.charges.byCategory.map((c) => (
                <li key={c.category}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-gray-700 dark:text-gray-200">{CATEGORY_LABEL[c.category] ?? c.category}</span>
                    <span className="num shrink-0 text-gray-900 dark:text-white"><Money amount={c.monthlyAverage} currency={cur} /></span>
                  </div>
                  <div className="mt-1.5"><ProgressLine percent={c.share * 100} /></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel
          index={9}
          title="Ménage"
          subtitle="Vos dépenses personnelles et les revenus du foyer hors de vos boutiques."
          action={<button type="button" onClick={() => setHhOpen(true)} className={cx(ghostBtn, "h-10 px-4")}><PencilIcon aria-hidden="true" className="h-4 w-4" />{householdFilled ? "Modifier" : "Renseigner"}</button>}
        >
          {!hh.declared ? (
            <Empty
              icon={<TaskIcon aria-hidden="true" />}
              title="Ménage non renseigné"
              hint="Sans vos dépenses personnelles, la capacité de remboursement serait surestimée : le dossier reste provisoire."
              action={<button type="button" onClick={() => setHhOpen(true)} className={pillButton.primary}><span className={pillButton.primaryIcon}><PlusIcon aria-hidden="true" /></span>Renseigner le ménage</button>}
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {hh.lines.map((l) => (
                <li key={l.key} className="flex items-center justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]">
                  <span className="text-gray-700 dark:text-gray-200">{l.label}</span>
                  <span className="num text-gray-900 dark:text-white"><Money amount={l.amount} currency={cur} /></span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]">
                <span className="text-gray-700 dark:text-gray-200">{`Imprévus (${pct(dossier.params.householdUnforeseenRate, 0)})`}</span>
                <span className="num text-gray-900 dark:text-white"><Money amount={hh.unforeseen} currency={cur} /></span>
              </li>
              <li className="flex items-center justify-between gap-3 rounded-2xl bg-brand-25 px-4 py-3 text-sm font-medium dark:bg-white/[0.06]">
                <span className="text-gray-900 dark:text-white">Total mensuel du ménage</span>
                <span className="num text-gray-900 dark:text-white"><Money amount={hh.total} currency={cur} /></span>
              </li>
              {hh.otherIncome > 0 && (
                <li className="flex items-center justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]">
                  <span className="text-gray-700 dark:text-gray-200">Autres revenus du foyer</span>
                  <span className="num text-gray-900 dark:text-white"><Money amount={hh.otherIncome} currency={cur} /></span>
                </li>
              )}
              {household.dependants > 0 && <li className="px-1 text-xs text-gray-500 dark:text-gray-400">{`${household.dependants} personne${household.dependants > 1 ? "s" : ""} à charge`}</li>}
            </ul>
          )}
        </Panel>
      </div>

      {/* Bilan et ratios */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-5" index={10} title="Bilan" subtitle="Ce que vous possédez et ce que vous devez aujourd'hui.">
          <p className="mb-2 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Actif</p>
          <ul className="flex flex-col gap-2">
            {balanceActif.map(([label, v]) => <BalanceRow key={label} label={label} value={v} currency={cur} />)}
            <BalanceRow label="Total de l'actif" value={b.totalAssets} currency={cur} strong />
          </ul>
          <p className="mb-2 mt-5 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Passif</p>
          <ul className="flex flex-col gap-2">
            {balancePassif.map(([label, v]) => <BalanceRow key={label} label={label} value={v} currency={cur} />)}
            <BalanceRow label="Total du passif" value={b.totalDebts + b.equity} currency={cur} strong />
          </ul>
        </Panel>
        <Panel className="lg:col-span-7" index={11} title="Ratios" subtitle="Chaque ratio est comparé au seuil usuel des institutions financières.">
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {dossier.ratios.map((r) => (
              <li key={r.key} className="flex flex-col gap-2 rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-gray-800 dark:text-gray-100">{r.label}</p>
                  <StatusPill tone={VERDICT[r.verdict].tone}>{VERDICT[r.verdict].label}</StatusPill>
                </div>
                <p className="num text-2xl font-light text-gray-900 dark:text-white">{r.value === null ? "—" : r.unit === "jours" ? `${Math.round(r.value)} jours` : pct(r.value)}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{`Seuil : ${COMPARATOR[r.comparator]} ${r.unit === "jours" ? `${r.threshold} jours` : pct(r.threshold, 0)}`}</p>
                <p className="text-xs text-gray-600 dark:text-gray-300">{r.message}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

        </>
      )}

      <p className="px-2 pb-4 text-center text-xs text-gray-500 dark:text-gray-400">Estimation indicative fondée sur vos données. La décision de crédit appartient à l&apos;institution financière.</p>

      {hhOpen && <HouseholdDrawer isOpen onClose={() => setHhOpen(false)} household={household} />}
      {gOpen && <GuaranteesDrawer isOpen onClose={() => setGOpen(false)} household={household} />}
    </div>
  );
}

function BalanceRow({ label, value, currency, strong }: { label: string; value: number; currency: "USD" | "CDF"; strong?: boolean }) {
  return (
    <li className={cx("flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm", strong ? "bg-brand-25 font-medium dark:bg-white/[0.06]" : "bg-gray-50 dark:bg-white/[0.03]")}>
      <span className="text-gray-700 dark:text-gray-200">{label}</span>
      <span className={cx("num", value < 0 ? "text-error-600 dark:text-error-400" : "text-gray-900 dark:text-white")}>
        {value < 0 && "−"}
        <Money amount={Math.abs(value)} currency={currency} />
      </span>
    </li>
  );
}
