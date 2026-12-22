"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import LoanSimulator from "@/app/(admin)/financement/LoanSimulator";
import Money from "@/components/common/Money";
import BarSeriesChart from "@/components/console/BarSeriesChart";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, ProgressLine, Segmented, StatusPill, cx, pillButton, rise, type Tone } from "@/components/console/ui";
import { showDate } from "@/components/partner/share-ui";
import { AlertIcon, BoltIcon, DollarLineIcon, DownloadIcon, LockIcon, PieChartIcon, TaskIcon } from "@/icons";
import type { CreditDossier, RatioResult, Severity } from "@/lib/credit/analysis";
import { SHARE_SCOPE_LABELS, type ShareScope } from "@/lib/partners/sharing";

const STATUS_TONE: Record<CreditDossier["summary"]["status"], { tone: Tone; label: string }> = {
  COMPLET: { tone: "success", label: "Dossier complet" },
  PROVISOIRE: { tone: "warning", label: "Dossier provisoire" },
  INSUFFISANT: { tone: "error", label: "Dossier insuffisant" },
};
const VERDICT: Record<RatioResult["verdict"], { tone: Tone; label: string }> = {
  bon: { tone: "success", label: "Bon" }, limite: { tone: "warning", label: "Limite" }, faible: { tone: "error", label: "Faible" }, indéfini: { tone: "neutral", label: "Indéfini" },
};
const SEVERITY: Record<Severity, Tone> = { info: "info", warning: "warning", critical: "error" };
const SEVERITY_LABEL: Record<Severity, string> = { info: "Information", warning: "Attention", critical: "Important" };
const CATEGORY_LABEL: Record<string, string> = { RENT: "Loyer", SALARY: "Salaires", UTILITIES: "Eau, électricité et internet", TRANSPORT: "Transport", TAX: "Taxes", OTHER: "Autres charges" };
const COMPARATOR: Record<RatioResult["comparator"], string> = { ">": "supérieur à", ">=": "au moins", "<=": "au plus" };

const pct = (v: number | null, digits = 1) => (v === null ? "—" : `${(v * 100).toFixed(digits).replace(".", ",")} %`);
const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" });
};

function NotShared({ scope }: { scope: ShareScope }) {
  return (
    <Panel>
      <Empty icon={<LockIcon aria-hidden="true" />} title="Section non partagée" hint={`Le commerçant n'a pas inclus « ${SHARE_SCOPE_LABELS[scope].label} » dans son consentement.`} />
    </Panel>
  );
}

/** Dossier de financement d'un tenant, lecture seule : aucune action d'édition, uniquement les sections consenties. */
export default function PartnerDossierView({
  dossier, scopes, tenantName, anneeLabel, expiresAt, shareId, anneeId, rate, canExport,
}: {
  dossier: CreditDossier;
  scopes: ShareScope[];
  tenantName: string;
  anneeLabel: string;
  expiresAt: string | null;
  shareId: string;
  anneeId: string;
  rate: number;
  canExport: boolean;
}) {
  const router = useRouter();
  const has = (s: ShareScope) => scopes.includes(s);
  const cur = dossier.currency;
  const s = dossier.summary;
  const t = dossier.results.table;
  const hh = dossier.household;
  const b = dossier.balance;
  const [rateInput, setRateInput] = useState(String(rate));

  const M = (v: number | null | undefined) => (v === null || v === undefined ? <span className="text-gray-400">Non calculable</span> : <Money amount={v} currency={cur} />);
  const href = (c: "USD" | "CDF", r = rate) => `/partenaire/dossiers/${shareId}/${anneeId}?currency=${c}&rate=${r}`;
  const applyRate = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(rateInput.replace(",", "."));
    if (Number.isFinite(n) && n >= 100 && n <= 100000) router.push(href(cur, Math.round(n * 100) / 100));
    else setRateInput(String(rate));
  };

  const monthly = dossier.results.revenue.monthly;
  const chartSeries = useMemo(() => [{ id: cur, label: `Ventes (${cur})`, data: monthly.map((m) => m.revenue), currency: cur }], [monthly, cur]);
  const rev = t.revenue;
  const ofRev = (v: number | null) => (v === null || !(rev > 0) ? "—" : pct(v / rev));
  const showAmount = s.status === "COMPLET" && s.recommendedAmount !== null && s.recommendedAmount > 0;
  const constraintText: Record<string, string> = {
    CAPACITE: "Montant limité par la capacité de remboursement : l'échéance ne dépasse pas la part de revenu disponible retenue.",
    GARANTIES: "Montant limité par les garanties : leur valeur retenue doit couvrir le crédit au niveau exigé.",
    BESOIN: "Montant correspondant au besoin déclaré.",
    AUCUNE: "",
  };

  const steps: Array<{ label: string; sign: string; value: number | null; note?: string; strong?: boolean }> = [
    { label: "Chiffre d'affaires mensuel retenu", sign: "", value: rev, strong: true },
    { label: "Coût d'achat des marchandises vendues (CMV)", sign: "−", value: t.cmv, note: dossier.results.cmv.note },
    { label: "Marge brute", sign: "=", value: t.grossMargin, strong: true },
    { label: "Charges de l'activité", sign: "−", value: t.charges },
    { label: "Revenu net d'exploitation", sign: "=", value: t.netOperatingIncome, strong: true },
  ];
  const balanceActif: Array<[string, number]> = [["Liquidités", b.cash], ["Créances à encaisser", b.receivables], [b.stockValuedAtSalePrice ? "Stock (au prix de vente)" : "Stock (au coût d'achat)", b.stock], ["Immobilisations (valeur nette)", b.fixedAssets]];
  const balancePassif: Array<[string, number]> = [["Dettes à court terme", b.shortTermDebts], ["Dettes à long terme", b.longTermDebts], ["Fonds propres", b.equity]];


  const coverage = dossier.guarantees.coverage;
  const requiredCoverage = dossier.params.collateralCoverage;
  const covered = coverage !== null && coverage >= requiredCoverage - 1e-6;
  const severityOrder: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };
  const notices = [
    // Les données manquantes figurent au PDF : on ne les montre à l'écran que si tout est partagé, comme lui.
    ...(canExport ? dossier.dataQuality.missing.map((m) => ({ key: `m-${m.field}`, severity: m.severity, message: `Donnée manquante : ${m.field}. ${m.impact}` })) : []),
    ...dossier.signals.map((sg) => ({ key: sg.code, severity: sg.severity, message: sg.message })),
  ].sort((x, y) => severityOrder[x.severity] - severityOrder[y.severity]);
  const sections: Array<{ id: string; label: string }> = [
    { id: "resultats", label: "Résultats" }, { id: "bilan", label: "Bilan" }, { id: "ratios", label: "Ratios" },
    { id: "garanties", label: "Garanties" }, { id: "menage", label: "Ménage" }, { id: "simulateur", label: "Simulateur" },
  ];
  const notShared = <span className="text-gray-400">Non partagé</span>;
  // Les montants en francs sont longs : on réduit le chiffre des cartes pour qu'il ne soit jamais tronqué.
  const figure = (v: React.ReactNode) => (cur === "CDF" ? <span className="text-[26px] xl:text-[23px] 2xl:text-[30px]">{v}</span> : v);

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Espace partenaire", href: "/partenaire" }, { label: "Dossiers partagés", href: "/partenaire/dossiers" }, { label: tenantName }]}
        eyebrow={`Dossier de financement · ${anneeLabel} · lecture seule`}
        title={tenantName}
        subtitle={`${expiresAt ? `Partagé avec votre institution jusqu'au ${showDate(expiresAt)}. ` : ""}Estimation indicative : la décision de crédit vous appartient.`}
        actions={
          canExport ? (
            <a href={`/api/partner/dossier/${shareId}/${anneeId}/pdf?currency=${cur}&rate=${rate}`} className={pillButton.primary}>
              <span className={pillButton.primaryIcon}><DownloadIcon aria-hidden="true" /></span>Télécharger le PDF
            </a>
          ) : (
            <span className="max-w-xs text-xs text-gray-500 dark:text-gray-400">PDF indisponible : le commerçant n&apos;a pas partagé toutes les sections.</span>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <Segmented<"USD" | "CDF"> value={cur} onChange={(c) => router.push(href(c))} options={[{ value: "USD", label: "USD" }, { value: "CDF", label: "CDF" }]} />
        <form onSubmit={applyRate} className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <label htmlFor="rate">1 USD =</label>
          <input id="rate" inputMode="decimal" value={rateInput} onChange={(e) => setRateInput(e.target.value)} className="h-11 w-24 rounded-full border border-gray-200 bg-white px-3 text-sm text-gray-800 dark:border-white/10 dark:bg-white/[0.05] dark:text-white" />
          CDF
          <button type="submit" className="inline-flex h-11 items-center rounded-full px-3 text-brand-600 underline underline-offset-4 dark:text-brand-300">Appliquer</button>
        </form>
      </div>

      {/* L'essentiel pour l'agent de crédit : montant finançable et garanties, côte à côte. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section style={rise(1)} className="platform-rise relative flex flex-col overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] sm:p-8 lg:col-span-8">
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <div className="relative flex flex-1 flex-col">
            <span className="self-start rounded-full bg-white dark:bg-brand-900"><StatusPill tone={STATUS_TONE[s.status].tone}>{STATUS_TONE[s.status].label}</StatusPill></span>
            <p className="mt-5 text-base text-white/80">Montant finançable recommandé</p>
            {showAmount ? (
              <>
                <p className="num mt-2 text-[34px] font-light leading-none sm:text-[56px]"><Money amount={s.recommendedAmount ?? 0} currency={cur} /></p>
                {constraintText[s.limitingConstraint] && <p className="mt-4 max-w-2xl text-sm text-white/80">{constraintText[s.limitingConstraint]}</p>}
                <dl className="mt-auto grid grid-cols-1 gap-2 pt-6 sm:grid-cols-3">
                  {[
                    { label: "Échéance mensuelle", value: <Money amount={s.installment ?? 0} currency={cur} /> },
                    { label: "Durée", value: `${s.durationMonths} mois` },
                    { label: "Part de la capacité utilisée", value: pct(s.installmentToCapacity, 0) },
                  ].map((f) => (
                    <div key={f.label} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/15">
                      <dt className="text-xs text-white/70">{f.label}</dt>
                      <dd className="num mt-1 text-xl font-light">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <>
                <p className="mt-2 text-3xl font-light sm:text-4xl">{s.status === "INSUFFISANT" ? "Pas encore calculable" : s.status === "PROVISOIRE" ? "À confirmer" : "Aucun montant"}</p>
                <p className="mt-4 max-w-2xl text-sm text-white/80">
                  {s.status === "PROVISOIRE" ? "Des informations essentielles manquent au dossier : voir les points à vérifier ci-dessous." : dossier.recommendation.reason}
                </p>
              </>
            )}
          </div>
        </section>

        <Panel index={2} className="lg:col-span-4" title="Garanties retenues" subtitle="Après décote.">
          {!has("GARANTIES") ? (
            <Empty icon={<LockIcon aria-hidden="true" />} title="Non partagées" hint="Le commerçant n'a pas inclus les garanties." />
          ) : (
            <div className="flex h-full flex-col">
              <p className="num text-[34px] font-light leading-none text-gray-900 dark:text-white"><Money amount={dossier.guarantees.total} currency={cur} /></p>
              {showAmount && coverage !== null && (
                <div className="mt-4">
                  <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                    <span className="text-gray-700 dark:text-gray-200">Couverture {pct(coverage, 0)}</span>
                    <StatusPill tone={covered ? "success" : "warning"}>{`exigée ${pct(requiredCoverage, 0)}`}</StatusPill>
                  </div>
                  <ProgressLine percent={(coverage / requiredCoverage) * 100} tone={covered ? "success" : "warning"} />
                </div>
              )}
              {dossier.guarantees.items.length === 0 ? (
                <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">Aucune garantie mobilisable déclarée.</p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {[...dossier.guarantees.items].sort((x, y) => y.value - x.value).slice(0, 3).map((g) => (
                    <li key={`${g.kind}-${g.label}`} className="flex justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-2.5 text-sm dark:bg-white/[0.03]">
                      <span className="truncate text-gray-700 dark:text-gray-200">{g.label}</span>
                      <span className="num shrink-0 text-gray-900 dark:text-white"><Money amount={g.value} currency={cur} /></span>
                    </li>
                  ))}
                </ul>
              )}
              <a href="#garanties" className="mt-auto inline-flex min-h-11 items-center self-start pt-2 text-sm text-brand-600 underline underline-offset-4 dark:text-brand-300">Voir le détail</a>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard index={3} icon={<DollarLineIcon aria-hidden="true" />} label="CA mensuel retenu" value={figure(has("RESULTATS") ? <Money amount={dossier.results.revenue.retained} currency={cur} /> : notShared)} />
        <StatCard index={4} icon={<PieChartIcon aria-hidden="true" />} label="Marge brute" value={figure(has("RESULTATS") ? M(t.grossMargin) : notShared)} hint={has("RESULTATS") && t.grossMargin !== null && rev > 0 ? `${pct(t.grossMargin / rev)} du CA` : undefined} />
        <StatCard index={5} icon={<TaskIcon aria-hidden="true" />} label="Revenu disponible" value={figure(M(hh.capacity.disposableIncome))} hint={hh.capacity.disposableIncome !== null ? "par mois" : undefined} />
        <StatCard index={6} icon={<BoltIcon aria-hidden="true" />} iconColor="success" label="Capacité de remboursement" value={figure(M(hh.capacity.capacity))} hint={hh.capacity.capacity !== null ? "par mois" : undefined} />
      </div>

      {notices.length > 0 && (
        <Panel index={7} title="Points à vérifier" subtitle="Relevés par l'analyse, les plus importants en premier.">
          <ul className="grid gap-2 md:grid-cols-2">
            {notices.map((n) => (
              <li key={n.key} className="flex items-start gap-3 rounded-2xl bg-gray-50 p-3.5 dark:bg-white/[0.03]">
                <StatusPill tone={SEVERITY[n.severity]} dot={false}><AlertIcon aria-hidden="true" className="h-3.5 w-3.5" /><span className="sr-only">{SEVERITY_LABEL[n.severity]}</span></StatusPill>
                <p className="text-sm text-gray-700 dark:text-gray-200">{n.message}</p>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <nav aria-label="Sections du dossier" className="flex flex-wrap gap-2">
        {sections.map((sec) => <a key={sec.id} href={`#${sec.id}`} className={cx(pillButton.ghost, "!px-4")}>{sec.label}</a>)}
      </nav>

      {/* Tableau de résultats */}
      <div id="resultats" className="scroll-mt-24">
      {has("RESULTATS") ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Panel className="lg:col-span-7" index={7} title="Tableau de résultats" subtitle="Montants mensuels et part du chiffre d'affaires.">
            <ul className="flex flex-col gap-2">
              {steps.map((st) => (
                <li key={st.label} className={cx("flex items-center justify-between gap-3 rounded-2xl p-3.5", st.strong ? "bg-brand-25 dark:bg-white/[0.06]" : "bg-gray-50 dark:bg-white/[0.03]")}>
                  <div className="min-w-0">
                    <p className={cx("text-sm text-gray-900 dark:text-white", st.strong && "font-medium")}>{st.sign && <span aria-hidden="true" className="mr-2 text-gray-400">{st.sign}</span>}{st.label}</p>
                    {st.note && <p className="line-clamp-2 text-xs text-gray-500 dark:text-gray-400">{st.note}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="num text-[15px] text-gray-900 dark:text-white">{M(st.value)}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{ofRev(st.value)}</p>
                  </div>
                </li>
              ))}
            </ul>
            {dossier.charges.byCategory.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-sm text-gray-900 dark:text-white">Charges par catégorie</p>
                <ul className="space-y-2">
                  {dossier.charges.byCategory.map((c) => (
                    <li key={c.category} className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                      <div className="flex justify-between gap-3 text-sm"><span className="text-gray-700 dark:text-gray-200">{CATEGORY_LABEL[c.category] ?? c.category}</span><span className="num text-gray-900 dark:text-white"><Money amount={c.monthlyAverage} currency={cur} /></span></div>
                      <div className="mt-2"><ProgressLine percent={Math.round(c.share * 100)} /></div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>
          <Panel className="lg:col-span-5" index={8} title="Ventes mensuelles retenues" subtitle={`Les ${monthly.length} derniers mois complets, en ${cur}.`}>
            {monthly.length === 0 ? <Empty icon={<PieChartIcon aria-hidden="true" />} title="Aucune vente sur les mois complets" /> : (
              <>
                <BarSeriesChart categories={monthly.map((m) => monthLabel(m.month))} series={chartSeries} height={250} />
                <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">{dossier.results.revenue.method}.</p>
              </>
            )}
          </Panel>
        </div>
      ) : <NotShared scope="RESULTATS" />}
      </div>

      {/* Bilan */}
      <div id="bilan" className="scroll-mt-24">
      {has("BILAN") ? (
        <Panel index={9} title="Bilan" subtitle="Situation du commerce à la date de référence.">
          <div className="grid gap-4 md:grid-cols-2">
            {[{ title: "Actif", rows: balanceActif, total: b.totalAssets }, { title: "Passif", rows: balancePassif, total: b.totalDebts + b.equity }].map((col) => (
              <div key={col.title}>
                <p className="mb-2 text-sm text-gray-900 dark:text-white">{col.title}</p>
                <ul className="space-y-2">
                  {col.rows.map(([label, value]) => (
                    <li key={label} className="flex justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]"><span className="text-gray-700 dark:text-gray-200">{label}</span><span className="num text-gray-900 dark:text-white"><Money amount={value} currency={cur} /></span></li>
                  ))}
                  <li className="flex justify-between gap-3 rounded-2xl bg-brand-25 px-4 py-3 text-sm font-medium text-gray-900 dark:bg-white/[0.06] dark:text-white"><span>Total {col.title.toLowerCase()}</span><span className="num"><Money amount={col.total} currency={cur} /></span></li>
                </ul>
              </div>
            ))}
          </div>
        </Panel>
      ) : <NotShared scope="BILAN" />}
      </div>

      {/* Ratios */}
      <div id="ratios" className="scroll-mt-24">
      {has("RATIOS") ? (
        <Panel index={10} title="Ratios" subtitle="Comparés aux seuils usuels des institutions.">
          {dossier.ratios.length === 0 ? <Empty icon={<PieChartIcon aria-hidden="true" />} title="Aucun ratio calculable" /> : (
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {dossier.ratios.map((r) => (
                <li key={r.key} className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                  <div className="flex items-start justify-between gap-2"><p className="text-sm text-gray-900 dark:text-white">{r.label}</p><StatusPill tone={VERDICT[r.verdict].tone}>{VERDICT[r.verdict].label}</StatusPill></div>
                  <p className="num mt-2 text-[22px] font-light text-gray-900 dark:text-white">{r.value === null ? "—" : r.unit === "jours" ? `${Math.round(r.value)} j` : pct(r.value)}</p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{`Seuil : ${COMPARATOR[r.comparator]} ${r.unit === "jours" ? `${r.threshold} j` : pct(r.threshold, 0)}`}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : <NotShared scope="RATIOS" />}
      </div>

      {/* Garanties */}
      <div id="garanties" className="scroll-mt-24">
      {has("GARANTIES") ? (
        <Panel index={11} title="Garanties" subtitle={dossier.guarantees.coverage !== null ? `Couverture : ${pct(dossier.guarantees.coverage, 0)}` : "Valeur retenue des garanties mobilisables."}>
          {dossier.guarantees.items.length === 0 ? <Empty icon={<LockIcon aria-hidden="true" />} title="Aucune garantie déclarée" /> : (
            <ul className="grid gap-2 md:grid-cols-2">
              {dossier.guarantees.items.map((g) => (
                <li key={`${g.kind}-${g.label}`} className="rounded-2xl bg-gray-50 p-3.5 dark:bg-white/[0.03]">
                  <div className="flex items-start justify-between gap-3"><p className="text-sm text-gray-900 dark:text-white">{g.label}</p><span className="num text-sm text-gray-900 dark:text-white"><Money amount={g.value} currency={cur} /></span></div>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Valeur <Money amount={g.baseValue} currency={cur} />, retenue à {pct(g.factor, 0)}{g.note && g.kind !== "IMMOBILISATION" ? ` · ${g.note}` : ""}
                  </p>
                </li>
              ))}
              <li className="rounded-2xl bg-brand-25 p-3.5 text-sm font-medium text-gray-900 dark:bg-white/[0.06] dark:text-white"><div className="flex justify-between"><span>Total retenu</span><span className="num"><Money amount={dossier.guarantees.total} currency={cur} /></span></div></li>
            </ul>
          )}
        </Panel>
      ) : <NotShared scope="GARANTIES" />}
      </div>

      {/* Ménage */}
      <div id="menage" className="scroll-mt-24">
      {has("MENAGE") ? (
        <Panel index={12} title="Dépenses du ménage" subtitle={hh.declared ? "Déclarées par le commerçant." : "Non renseignées par le commerçant."}>
          {!hh.declared ? <Empty icon={<TaskIcon aria-hidden="true" />} title="Ménage non renseigné" hint="La capacité de remboursement reste provisoire tant que les charges du ménage ne sont pas déclarées." /> : (
            <ul className="space-y-2">
              {hh.lines.map((l) => (
                <li key={l.key} className="flex justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]"><span className="text-gray-700 dark:text-gray-200">{l.label}</span><span className="num text-gray-900 dark:text-white"><Money amount={l.amount} currency={cur} /></span></li>
              ))}
              <li className="flex justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]"><span className="text-gray-700 dark:text-gray-200">Imprévus</span><span className="num text-gray-900 dark:text-white"><Money amount={hh.unforeseen} currency={cur} /></span></li>
              <li className="flex justify-between gap-3 rounded-2xl bg-brand-25 px-4 py-3 text-sm font-medium text-gray-900 dark:bg-white/[0.06] dark:text-white"><span>Total du ménage</span><span className="num"><Money amount={hh.total} currency={cur} /></span></li>
              {hh.otherIncome > 0 && <li className="flex justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]"><span className="text-gray-700 dark:text-gray-200">Autres revenus du foyer (hors activité)</span><span className="num text-gray-900 dark:text-white"><Money amount={hh.otherIncome} currency={cur} /></span></li>}
            </ul>
          )}
        </Panel>
      ) : <NotShared scope="MENAGE" />}
      </div>

      {/* Simulateur */}
      <div id="simulateur" className="scroll-mt-24">
      {/* La clé remonte le simulateur quand la devise ou le taux changent : il ne garde pas un montant saisi dans l'autre monnaie. */}
      {has("SIMULATEUR") ? <LoanSimulator key={`${cur}-${rate}`} dossier={dossier} audience="partner" /> : <NotShared scope="SIMULATEUR" />}
      </div>

      <p className="text-xs text-gray-500 dark:text-gray-400">
        Cette consultation est enregistrée et visible du commerçant. Aucune donnée personnelle de ses clients n&apos;est partagée.{" "}
        <Link href="/partenaire/dossiers" className="text-brand-600 underline underline-offset-4 dark:text-brand-300">Retour aux dossiers</Link>
      </p>
    </div>
  );
}
