import Link from "next/link";
import { notFound } from "next/navigation";
import { getTenantDetail } from "@/lib/platform/data";
import { getPreferredCurrency } from "@/lib/utils/currency-server";
import { Avatar, Breadcrumb, Empty, Panel, ProgressLine, StatusPill, cx, rise, table, type Tone } from "@/components/platform/ui";
import { AngleLeftIcon, BoxIcon, CalenderIcon, CopyIcon, DollarLineIcon, EnvelopeIcon, GroupIcon, LockIcon, ShootingStarIcon, TimeIcon, UserIcon } from "@/icons";

export const dynamic = "force-dynamic";

const TZ = "Africa/Kinshasa";
const fmtDate = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });

const ACCOUNT: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: "Actif", tone: "success" },
  SUSPENDED: { label: "Suspendu", tone: "error" },
  PENDING: { label: "En attente", tone: "warning" },
  INACTIVE: { label: "Inactif", tone: "neutral" },
};
const PAY: Record<string, { label: string; tone: Tone }> = {
  PAID: { label: "Payé", tone: "success" },
  PENDING: { label: "En attente", tone: "warning" },
  FAILED: { label: "Échoué", tone: "error" },
};
const EXERCISE: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: "En cours", tone: "info" },
  PENDING: { label: "À démarrer", tone: "warning" },
  COMPLETED: { label: "Clôturé", tone: "neutral" },
};
const KIND: Record<string, string> = { ABONNEMENT: "Abonnement", CHANGEMENT_PLAN: "Changement de plan", RECHARGE_SMS: "Recharge SMS" };

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, preference] = await Promise.all([getTenantDetail(id), getPreferredCurrency()]);
  if (!detail) notFound();

  const { tenant, payments, referral, exercises, stores } = detail;
  const account = ACCOUNT[tenant.status] ?? { label: tenant.status, tone: "neutral" as Tone };
  const totalsShown = preference === "ALL" ? detail.paidTotals : detail.paidTotals.filter((t) => t.currency === preference);
  const totalsOther = preference === "ALL" ? [] : detail.paidTotals.filter((t) => t.currency !== preference);

  // Progression vers le prochain palier de réduction parrain (tous les `step` filleuls payants).
  const nextStepAt = referral.reduction >= referral.maxReduction ? null : (Math.floor(referral.paidReferrals / referral.step) + 1) * referral.step;
  const stepProgress = nextStepAt ? ((referral.paidReferrals % referral.step) / referral.step) * 100 : 100;

  const infoRows = [
    { icon: <EnvelopeIcon />, label: "Email", value: tenant.email },
    { icon: <UserIcon />, label: "Téléphone", value: tenant.telephone || "—" },
    { icon: <LockIcon />, label: "Matricule de connexion", value: tenant.matricule, mono: true },
    { icon: <CopyIcon />, label: "Référence", value: tenant.nRef, mono: true },
    { icon: <CalenderIcon />, label: "Inscrite le", value: fmtDate(tenant.createdAt) },
    { icon: <ShootingStarIcon />, label: "Code promo à l'inscription", value: tenant.signupPromoCode ?? "Aucun", mono: !!tenant.signupPromoCode },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* En-tête : fil d'Ariane, retour + identité */}
      <div className="platform-rise -ml-2">
        <Breadcrumb items={[{ label: "Supervision", href: "/platform" }, { label: "Comptes", href: "/platform/tenants" }, { label: tenant.designation }]} />
      </div>
      <div className="platform-rise flex flex-wrap items-center gap-4">
        <Link
          href="/platform/tenants"
          aria-label="Retour aux comptes"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-gray-700 shadow-[0_1px_2px_rgba(16,43,80,0.08)] transition hover:-translate-x-0.5 dark:bg-white/[0.06] dark:text-gray-200 [&_svg]:h-5 [&_svg]:w-5"
        >
          <AngleLeftIcon />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-gray-500 dark:text-gray-400">Fiche entreprise</p>
          <h1 className="truncate text-[28px] font-light leading-tight tracking-tight text-gray-900 dark:text-white sm:text-[36px]">{tenant.designation}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone={account.tone}>{account.label}</StatusPill>
          <StatusPill tone="brand" dot={false}>
            Plan {tenant.plan}
          </StatusPill>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Carte profil (motif modern.webp « Detailed Information ») */}
        <Panel index={1} className="lg:col-span-4">
          <div className="flex items-center gap-4">
            <Avatar name={tenant.designation} seed={tenant.id} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-lg text-gray-900 dark:text-white">{tenant.designation}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {stores.length} boutique{stores.length > 1 ? "s" : ""} · {exercises.length} exercice{exercises.length > 1 ? "s" : ""}
              </p>
            </div>
          </div>
          <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {infoRows.map((r) => (
              <li key={r.label} className="flex items-center gap-3 rounded-2xl bg-gray-50 px-3 py-2.5 dark:bg-white/[0.03]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-500 dark:bg-white/10 dark:text-gray-300 [&_svg]:h-4 [&_svg]:w-4">{r.icon}</span>
                <div className="min-w-0">
                  <p className="text-xs text-gray-500 dark:text-gray-400">{r.label}</p>
                  <p className={cx("truncate text-sm text-gray-900 dark:text-white", r.mono && "font-mono text-[13px]")}>{r.value}</p>
                </div>
              </li>
            ))}
          </ul>
          {stores.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">Boutiques</p>
              <div className="flex flex-wrap gap-2">
                {stores.map((s) => (
                  <span key={s.id} className="inline-flex items-center gap-1.5 rounded-full bg-brand-25 px-3 py-1.5 text-xs text-brand-600 dark:bg-white/[0.05] dark:text-brand-200 [&_svg]:h-3.5 [&_svg]:w-3.5">
                    <BoxIcon />
                    {s.designation}
                  </span>
                ))}
              </div>
            </div>
          )}
        </Panel>

        <div className="grid grid-cols-1 gap-4 lg:col-span-8 lg:grid-cols-2">
          {/* Total payé */}
          <div
            style={rise(2)}
            className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-400 p-6 text-white shadow-[0_20px_40px_-18px_rgba(18,74,153,0.75)]"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-14 h-48 w-48 rounded-full bg-white/10" />
            <div className="relative flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 [&_svg]:h-5 [&_svg]:w-5">
                <DollarLineIcon />
              </span>
              <p className="text-[15px] text-white/90">Total payé à ELMES-TEKA</p>
            </div>
            <div className="relative mt-6">
              {totalsShown.length === 0 ? (
                <p className="num text-[38px] font-light leading-none">0</p>
              ) : (
                totalsShown.map((t) => (
                  <p key={t.currency} className="num text-[38px] font-light leading-tight">
                    {t.amount.toLocaleString("fr-FR")} <span className="text-[0.5em] text-white/75">{t.currency}</span>
                  </p>
                ))
              )}
              <p className="mt-2 text-xs text-white/75">
                {totalsShown.reduce((n, t) => n + t.count, 0)} paiement(s) réussi(s)
                {totalsOther.length > 0 && ` · aussi ${totalsOther.map((t) => `${t.amount.toLocaleString("fr-FR")} ${t.currency}`).join(", ")}`}
              </p>
            </div>
          </div>

          {/* Parrainage */}
          <Panel index={3} title="Parrainage" subtitle="Filleuls invités par cette entreprise">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-xl border border-dashed border-brand-300 bg-brand-25 px-3 py-1.5 font-mono text-sm text-brand-600 dark:border-brand-400/40 dark:bg-white/5 dark:text-brand-300">
                {referral.code ?? "Pas de code"}
              </span>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                Réduction parrain : <span className="num text-gray-900 dark:text-white">{referral.reduction}%</span>
              </span>
            </div>
            <div className="mt-5 flex items-end justify-between">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Filleuls payants</p>
                <p className="num text-[34px] font-light leading-none text-gray-900 dark:text-white">
                  {referral.paidReferrals}
                  <span className="text-lg text-gray-400">/{referral.filleuls.length}</span>
                </p>
              </div>
              <p className="text-right text-xs text-gray-500 dark:text-gray-400">
                {nextStepAt ? `Palier suivant à ${nextStepAt} filleuls payants` : `Réduction maximale (${referral.maxReduction}%)`}
              </p>
            </div>
            <div className="mt-3">
              <ProgressLine percent={stepProgress} />
            </div>
            <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
              Parrain :{" "}
              {referral.parrain ? (
                <Link href={`/platform/tenants/${referral.parrain.id}`} className="text-brand-600 underline-offset-4 hover:underline dark:text-brand-300">
                  {referral.parrain.designation}
                </Link>
              ) : (
                <span className="text-gray-700 dark:text-gray-300">inscription directe</span>
              )}
            </p>
          </Panel>

          {/* Exercices */}
          <Panel index={4} title="Exercices" subtitle="Abonnements annuels de gestion" className="lg:col-span-2">
            {exercises.length === 0 ? (
              <Empty icon={<TimeIcon />} title="Aucun exercice" hint="Cette entreprise n'a pas encore créé d'exercice de gestion." />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {exercises.map((e) => {
                  const st = EXERCISE[e.status] ?? { label: e.status, tone: "neutral" as Tone };
                  const pay = PAY[e.paymentStatus] ?? { label: e.paymentStatus, tone: "neutral" as Tone };
                  return (
                    <div key={e.id} className={cx("rounded-[20px] p-4", e.active ? "bg-brand-500 text-white" : "bg-gray-50 dark:bg-white/[0.03]")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={cx("text-xs", e.active ? "text-white/80" : "text-gray-500 dark:text-gray-400")}>
                          {fmtDate(e.debut)} → {fmtDate(e.fin)}
                        </span>
                        {e.active && <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">actif</span>}
                      </div>
                      <p className={cx("mt-3 text-lg font-light", e.active ? "text-white" : "text-gray-900 dark:text-white")}>
                        Exercice {new Date(e.debut).getFullYear()}{e.plan ? ` · ${e.plan}` : ""}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <StatusPill tone={st.tone}>{st.label}</StatusPill>
                        <StatusPill tone={pay.tone}>{pay.label}</StatusPill>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* Historique des paiements */}
      <Panel index={5} title="Historique des paiements" subtitle="Abonnements, changements de plan et recharges SMS de cette entreprise.">
        {payments.length === 0 ? (
          <Empty icon={<DollarLineIcon />} title="Aucun paiement" hint="Les paiements FlexPay de cette entreprise apparaîtront ici." />
        ) : (
          <>
            <ul className="space-y-2 md:hidden">
              {payments.map((p) => {
                const st = PAY[p.status] ?? { label: p.status, tone: "neutral" as Tone };
                return (
                  <li key={p.id} className="rounded-2xl bg-gray-50 p-3.5 dark:bg-white/[0.03]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm text-gray-900 dark:text-white">{p.label}</p>
                        <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                          {fmtDate(p.date)} · {KIND[p.kind]}
                        </p>
                      </div>
                      <p className="num shrink-0 text-sm text-gray-900 dark:text-white">
                        {p.amount.toLocaleString("fr-FR")} {p.currency}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <StatusPill tone={st.tone}>{st.label}</StatusPill>
                      {p.discount && <span className="text-xs text-gray-500">{p.discount}</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className={cx(table.wrap, "hidden md:block")}>
              <table className={table.table}>
                <thead>
                  <tr>
                    {["Opération", "Type", "Date", "Montant", "Réduction", "Statut", "Commande FlexPay"].map((h) => (
                      <th key={h} className={table.th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const st = PAY[p.status] ?? { label: p.status, tone: "neutral" as Tone };
                    return (
                      <tr key={p.id} className={table.tr}>
                        <td className={cx(table.td, "text-gray-900 dark:text-white")}>{p.label}</td>
                        <td className={cx(table.td, "text-gray-500 dark:text-gray-400")}>{KIND[p.kind]}</td>
                        <td className={cx(table.td, "whitespace-nowrap text-gray-500 dark:text-gray-400")}>{fmtDate(p.date)}</td>
                        <td className={cx(table.td, "num whitespace-nowrap text-gray-900 dark:text-white")}>
                          {p.amount.toLocaleString("fr-FR")} <span className="text-xs text-gray-500">{p.currency}</span>
                        </td>
                        <td className={cx(table.td, "text-gray-500 dark:text-gray-400")}>{p.discount ?? "—"}</td>
                        <td className={table.td}>
                          <StatusPill tone={st.tone}>{st.label}</StatusPill>
                        </td>
                        <td className={cx(table.td, "font-mono text-xs text-gray-500")}>{p.orderNumber ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Panel>

      {/* Filleuls */}
      <Panel index={6} title="Filleuls" subtitle="Entreprises inscrites avec le code de parrainage" action={<span className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500 dark:bg-white/[0.06] [&_svg]:h-4 [&_svg]:w-4"><GroupIcon /></span>}>
        {referral.filleuls.length === 0 ? (
          <Empty icon={<ShootingStarIcon />} title="Aucun filleul" hint="Aucune entreprise ne s'est encore inscrite avec ce code." />
        ) : (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {referral.filleuls.map((f) => (
              <li key={f.id}>
                <Link href={`/platform/tenants/${f.id}`} className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3 transition hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]">
                  <Avatar name={f.designation} seed={f.id} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-gray-900 dark:text-white">{f.designation}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Inscrite le {fmtDate(f.createdAt)}</p>
                  </div>
                  <StatusPill tone={f.paying ? "success" : "neutral"}>{f.paying ? "Payant" : "Pas encore"}</StatusPill>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
