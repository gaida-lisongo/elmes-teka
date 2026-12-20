import Link from "next/link";
import StatCard from "@/components/platform/StatCard";
import RadialStat from "@/components/platform/RadialStat";
import PastelCard from "@/components/platform/PastelCard";
import PromoQuickCard from "@/components/platform/PromoQuickCard";
import MonthlyChart from "@/components/platform/MonthlyChart";
import { ArrowLink, Avatar, Empty, InlineStat, PageHeader, Panel, StatusPill, cx, rise, type Tone } from "@/components/platform/ui";
import { AlertIcon, BoltIcon, BoxIcon, CalenderIcon, DollarLineIcon, GroupIcon, PieChartIcon, UserIcon } from "@/icons";
import { getPlatformDashboard, getPlatformOverview, getPlatformPromos } from "@/lib/platform/data";
import { getPreferredCurrency } from "@/lib/utils/currency-server";

export const dynamic = "force-dynamic";

const TZ = "Africa/Kinshasa";
const statusTone: Record<string, Tone> = { PAID: "success", PENDING: "warning", FAILED: "error" };
const statusLabel: Record<string, string> = { PAID: "Payé", PENDING: "En attente", FAILED: "Échoué" };

function greeting(): string {
  const h = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: TZ }));
  return h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
}

export default async function PlatformOverviewPage() {
  const [data, promos, preference, dash] = await Promise.all([getPlatformOverview(), getPlatformPromos(), getPreferredCurrency(), getPlatformDashboard()]);
  const subscriptionTiles = [
    { label: "Payés", value: dash.subscriptions.paid, href: "/platform/tenants?subscription=PAID", tone: "bg-success-500" },
    { label: "Offerts", value: dash.subscriptions.free, href: "/platform/tenants?subscription=FREE", tone: "bg-brand-400" },
    { label: "En attente de paiement", value: dash.subscriptions.pending, href: "/platform/tenants?subscription=PENDING", tone: "bg-warning-500" },
    { label: "Sans abonnement", value: dash.subscriptions.none, href: "/platform/tenants?subscription=NONE", tone: "bg-gray-400" },
  ];

  // Jamais additionner USD et CDF : la devise de travail en grand, l'autre en retrait.
  const inPref = preference === "ALL" ? data.revenue : data.revenue.filter((r) => r.currency === preference);
  const elsewhere = preference === "ALL" ? [] : data.revenue.filter((r) => r.currency !== preference);
  const paidSubscriptions = inPref.reduce((n, r) => n + r.count, 0);

  const paidCount = data.payments.filter((p) => p.status === "PAID").length;
  const paidPercent = data.payments.length ? Math.round((paidCount / data.payments.length) * 100) : 0;
  const pendingPayments = data.payments.filter((p) => p.status === "PENDING").length;
  const failedPayments = data.payments.filter((p) => p.status === "FAILED").length;

  const recentTenantNames = Array.from(new Set(data.payments.map((p) => p.tenant)));
  const exercisesTotal = data.exercises.pending + data.exercises.active + data.exercises.completed || 1;
  const signupBars = data.monthly.slice(-7).map((m) => m.signups);

  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Console" }, { label: "Supervision" }]}
        eyebrow={<span className="capitalize">{today}</span>}
        title={`${greeting()}, voici la plateforme`}
        subtitle="Toutes les entreprises inscrites sur ELMES-TEKA, leurs exercices et leurs abonnements."
        aside={
          <div className="hidden flex-wrap gap-3 md:flex">
            <InlineStat
              icon={<UserIcon />}
              label="Nouvelles sur 30 jours"
              value={data.tenants.last30Days}
              note={<span className="text-gray-500 dark:text-gray-400">entreprises</span>}
            />
            <InlineStat icon={<BoltIcon />} label="Codes promo en cours" value={promos.filter((p) => p.state === "EN_COURS").length} />
          </div>
        }
      />

      {dash.toProcessCount > 0 && (
        <Link
          href="/platform/paiements"
          style={rise(1)}
          className="platform-rise flex items-center gap-4 rounded-[22px] bg-warning-50 px-5 py-4 text-sm text-warning-800 ring-1 ring-warning-200 transition hover:-translate-y-0.5 dark:bg-warning-500/10 dark:text-warning-300 dark:ring-warning-500/20"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-warning-600 dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5">
            <AlertIcon />
          </span>
          <span className="flex-1">
            <strong className="font-medium">{dash.toProcessCount}</strong> paiement{dash.toProcessCount > 1 ? "s" : ""} à vérifier (échoué ou en attente depuis plus d&apos;une heure).
          </span>
          <span className="shrink-0 font-medium">Voir les paiements →</span>
        </Link>
      )}

      {/* ── Rangée KPI ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          index={1}
          icon={<GroupIcon />}
          label="Entreprises"
          value={String(data.tenants.total)}
          trend={{ value: `+${data.tenants.last30Days}`, direction: "up" }}
          hint="sur 30 jours"
          href="/platform/tenants"
          bars={signupBars}
        />
        <StatCard index={2} icon={<BoxIcon />} label="Boutiques" value={String(data.stores)} hint={`${(data.stores / Math.max(1, data.tenants.total)).toFixed(1).replace(".", ",")} par entreprise`} />
        <StatCard
          index={3}
          icon={<PieChartIcon />}
          iconColor="success"
          label="Exercices actifs"
          value={String(data.exercises.active)}
          hint={`${data.exercises.pending} en attente · ${data.exercises.completed} clôturé${data.exercises.completed > 1 ? "s" : ""}`}
          bars={[data.exercises.completed, data.exercises.pending, data.exercises.active]}
        />

        {/* Carte héros : dégradé bleu confiance (motif fitness « Today's focus ») */}
        <div
          style={rise(4)}
          className="platform-rise relative flex min-h-[168px] flex-col justify-between overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-400 p-5 text-white shadow-[0_20px_40px_-18px_rgba(18,74,153,0.75)]"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-16 right-10 h-40 w-40 rounded-full bg-white/[0.07]" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 [&_svg]:h-5 [&_svg]:w-5">
                <DollarLineIcon />
              </span>
              <p className="text-[15px] leading-5 text-white/90">Abonnements encaissés</p>
            </div>
            <ArrowLink href="/platform/paiements" label="Voir les paiements" tone="glass" />
          </div>
          <div className="relative mt-5">
            {inPref.length === 0 ? (
              <p className="num text-[34px] font-light leading-none">0</p>
            ) : (
              inPref.map((r) => (
                <p key={r.currency} className={cx("num font-light leading-none", inPref.length > 1 ? "text-[26px] [&+&]:mt-1.5" : "text-[34px]")}>
                  {r.amount.toLocaleString("fr-FR")} <span className="text-[0.55em] font-normal text-white/75">{r.currency}</span>
                </p>
              ))
            )}
            <p className="mt-2.5 text-xs text-white/75">
              {paidSubscriptions} abonnement{paidSubscriptions > 1 ? "s" : ""} payé{paidSubscriptions > 1 ? "s" : ""}
              {elsewhere.length > 0 && ` · aussi ${elsewhere.map((r) => `${r.amount.toLocaleString("fr-FR")} ${r.currency}`).join(", ")}`}
            </p>
          </div>
        </div>
      </div>

      {/* ── Graphique 12 mois + jauge paiements ─────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel index={5} className="lg:col-span-8">
          <MonthlyChart monthly={data.monthly} />
        </Panel>

        <Panel index={6} title="Santé des paiements" subtitle={`Sur les ${data.payments.length} dernières transactions`} className="lg:col-span-4">
          <div className="flex justify-center pt-2">
            <RadialStat percent={paidPercent} label="réussis" gauge size={200} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: "Payés", value: paidCount, tone: "bg-success-500" },
              { label: "En attente", value: pendingPayments, tone: "bg-warning-500" },
              { label: "Échoués", value: failedPayments, tone: "bg-error-500" },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-gray-50 px-3 py-3 dark:bg-white/[0.04]">
                <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                  <span className={cx("h-1.5 w-1.5 rounded-full", s.tone)} />
                  {s.label}
                </p>
                <p className="num mt-1 text-xl font-light text-gray-900 dark:text-white">{s.value}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* ── Abonnements (liens vers les comptes filtrés) ───────────────── */}
      <Panel index={7} title="Abonnements des comptes" subtitle="Cliquez pour voir les comptes concernés" action={<ArrowLink href="/platform/tenants" label="Tous les comptes" />}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {subscriptionTiles.map((s) => (
            <Link key={s.label} href={s.href} className="group rounded-[20px] bg-gray-50 p-4 transition hover:-translate-y-0.5 hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]">
              <p className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                <span className={cx("h-2 w-2 rounded-full", s.tone)} />
                {s.label}
              </p>
              <p className="num mt-2 text-[28px] font-light leading-none text-gray-900 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-300">{s.value}</p>
            </Link>
          ))}
        </div>
      </Panel>

      {/* ── Paiements à traiter, inscriptions récentes, prochains événements ─ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel index={8} title="Paiements à traiter" subtitle="Échoués ou en attente depuis plus d'une heure" action={<ArrowLink href="/platform/paiements" label="Tous les paiements" />}>
          {dash.toProcess.length === 0 ? (
            <Empty icon={<DollarLineIcon />} title="Rien à traiter" hint="Tous les paiements sont à jour." />
          ) : (
            <ul className="space-y-2">
              {dash.toProcess.map((p) => (
                <li key={p.id}>
                  <Link href={p.tenantId ? `/platform/tenants/${p.tenantId}` : "/platform/paiements"} className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3 transition hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]">
                    <Avatar name={p.tenant} seed={p.tenantId} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-gray-900 dark:text-white">{p.tenant}</span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {p.amount.toLocaleString("fr-FR")} {p.currency} · {new Date(p.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: TZ })}
                      </span>
                    </span>
                    <StatusPill tone={p.status === "FAILED" ? "error" : "warning"}>{p.status === "FAILED" ? "Échoué" : "En attente"}</StatusPill>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel index={9} title="Dernières inscriptions" action={<ArrowLink href="/platform/tenants" label="Tous les comptes" />}>
          {dash.recentTenants.length === 0 ? (
            <Empty icon={<UserIcon />} title="Aucune inscription" hint="Les nouvelles entreprises apparaîtront ici." />
          ) : (
            <ul className="space-y-2">
              {dash.recentTenants.map((t) => (
                <li key={t.id}>
                  <Link href={`/platform/tenants/${t.id}`} className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3 transition hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]">
                    <Avatar name={t.designation} seed={t.id} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm text-gray-900 dark:text-white">{t.designation}</span>
                    <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">
                      {new Date(t.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: TZ })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel index={10} title="Prochains événements" action={<ArrowLink href="/platform/evenements" label="Gérer les événements" />}>
          {dash.upcomingEvents.length === 0 ? (
            <Empty icon={<CalenderIcon />} title="Aucun événement à venir" />
          ) : (
            <ul className="space-y-2">
              {dash.upcomingEvents.map((e) => {
                const d = new Date(e.startsAt);
                return (
                  <li key={e.id}>
                    <Link href={`/platform/evenements/${e.id}`} className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3 transition hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]">
                      <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-brand-600 dark:bg-white/10 dark:text-brand-200">
                        <span className="num text-sm leading-none">{d.toLocaleDateString("fr-FR", { day: "2-digit", timeZone: TZ })}</span>
                        <span className="text-[9px] uppercase">{d.toLocaleDateString("fr-FR", { month: "short", timeZone: TZ }).replace(".", "")}</span>
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm text-gray-900 dark:text-white">{e.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      {/* ── Exercices (cartes pastel) + codes promo ────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel
          index={7}
          className="lg:col-span-8"
          title={
            <span className="inline-flex items-center gap-3">
              <span className="rounded-full bg-brand-800 px-4 py-2 text-sm text-white dark:bg-white dark:text-brand-800">Exercices de gestion</span>
              <span className="text-sm text-gray-500 dark:text-gray-400">{exercisesTotal} au total</span>
            </span>
          }
          action={<ArrowLink href="/platform/tenants" label="Voir les comptes" />}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <PastelCard
              index={8}
              tint="warning"
              dateLabel="À démarrer"
              title="En attente"
              percent={Math.round((data.exercises.pending / exercisesTotal) * 100)}
              progressLabel={`${data.exercises.pending} exercice${data.exercises.pending > 1 ? "s" : ""}`}
              names={recentTenantNames}
              badge="attente"
            />
            <PastelCard
              index={9}
              tint="info"
              dateLabel="En cours"
              title="Actifs"
              percent={Math.round((data.exercises.active / exercisesTotal) * 100)}
              progressLabel={`${data.exercises.active} exercice${data.exercises.active > 1 ? "s" : ""}`}
              names={recentTenantNames}
              badge="actif"
            />
            <PastelCard
              index={10}
              tint="success"
              dateLabel="Terminé"
              title="Clôturés"
              percent={Math.round((data.exercises.completed / exercisesTotal) * 100)}
              progressLabel={`${data.exercises.completed} exercice${data.exercises.completed > 1 ? "s" : ""}`}
              names={recentTenantNames}
              badge="clôturé"
            />
          </div>
        </Panel>
        <div className="lg:col-span-4">
          <PromoQuickCard promos={promos} />
        </div>
      </div>

      {/* ── Derniers paiements : cartes compactes, le détail complet est dans la fiche de l'entreprise ── */}
      <Panel
        index={11}
        title="Derniers paiements"
        subtitle="Abonnements annuels et recharges SMS. Ouvrez une carte pour voir l'historique complet de l'entreprise."
      >
        {data.payments.length === 0 ? (
          <Empty icon={<DollarLineIcon />} title="Aucun paiement pour le moment" hint="Les abonnements FlexPay et recharges SMS apparaîtront ici." />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.payments.slice(0, 9).map((p) => {
              const card = (
                <>
                  <div className="flex items-center gap-3">
                    <Avatar name={p.tenant} seed={p.tenantId ?? p.tenant} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] text-gray-900 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-300">{p.tenant}</p>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">{p.label}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <p className="num text-[22px] font-light leading-none text-gray-900 dark:text-white">
                      {p.amount.toLocaleString("fr-FR")} <span className="text-xs text-gray-500">{p.currency}</span>
                    </p>
                    <div className="flex flex-col items-end gap-1.5">
                      <StatusPill tone={statusTone[p.status] ?? "neutral"}>{statusLabel[p.status] ?? p.status}</StatusPill>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">
                        {new Date(p.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: TZ })}
                      </span>
                    </div>
                  </div>
                </>
              );
              const cls = "group block rounded-[20px] bg-gray-50 p-4 transition hover:-translate-y-0.5 hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]";
              return (
                <li key={p.id}>
                  {p.tenantId ? (
                    <Link href={`/platform/tenants/${p.tenantId}`} className={cls}>
                      {card}
                    </Link>
                  ) : (
                    <div className={cls}>{card}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
