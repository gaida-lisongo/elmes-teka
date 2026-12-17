import Link from "next/link";
import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { getPlatformDashboard, getPlatformOverview } from "@/lib/platform/data";

export const dynamic = "force-dynamic";

const fmtDate = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Africa/Kinshasa", day: "numeric", month: "short", year: "numeric" });

function Stat({ label, value, hint, href }: { label: string; value: string | number; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-2 text-2xl font-bold text-gray-800 dark:text-white/90">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
    </>
  );
  const cls = "block rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]";
  return href ? (
    <Link href={href} className={`${cls} transition hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-brand-500`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Section({ title, action, children }: { title: string; action?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-800">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">{title}</h2>
        {action && (
          <Link href={action.href} className="text-sm font-medium text-brand-600 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-400">
            {action.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="px-5 py-8 text-center text-sm text-gray-500 dark:text-gray-400">{children}</p>;

export default async function PlatformOverviewPage() {
  const [d, overview] = await Promise.all([getPlatformDashboard(), getPlatformOverview()]);
  const revenue = d.revenue.length ? d.revenue.map((r) => `${r.amount.toLocaleString("fr-FR")} ${r.currency}`).join(" · ") : "0";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">Vue d&apos;ensemble</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">L&apos;essentiel de la plateforme ELMES-TEKA en un coup d&apos;œil.</p>
      </div>

      {d.toProcessCount > 0 && (
        <Link
          href="/platform/paiements"
          className="flex items-center justify-between gap-3 rounded-2xl border border-warning-200 bg-warning-50 px-5 py-4 text-sm text-warning-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400"
        >
          <span>
            <strong>{d.toProcessCount}</strong> paiement{d.toProcessCount > 1 ? "s" : ""} à vérifier (échoué ou en attente depuis plus d&apos;une heure).
          </span>
          <span className="shrink-0 font-medium">Voir les paiements</span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Comptes" value={d.tenants.total} hint={`${d.tenants.active} actifs · ${d.tenants.suspended} suspendus`} href="/platform/tenants" />
        <Stat label="Nouveaux (30 jours)" value={d.tenants.last30Days} hint={`${overview.tenants.referred} parrainés au total`} />
        <Stat label="Boutiques" value={overview.stores} hint={`${overview.exercises.active} exercices actifs`} />
        <Stat label="Revenus encaissés" value={revenue} hint="Abonnements payés" href="/platform/paiements" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Abonnements payés" value={d.subscriptions.paid} href="/platform/tenants?subscription=PAID" />
        <Stat label="Offerts" value={d.subscriptions.free} href="/platform/tenants?subscription=FREE" />
        <Stat label="En attente de paiement" value={d.subscriptions.pending} href="/platform/tenants?subscription=PENDING" />
        <Stat label="Sans abonnement" value={d.subscriptions.none} href="/platform/tenants?subscription=NONE" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Dernières inscriptions" action={{ href: "/platform/tenants", label: "Tous les comptes" }}>
          {d.recentTenants.length === 0 ? (
            <Empty>Aucune inscription pour le moment.</Empty>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {d.recentTenants.map((t) => (
                <li key={t.id}>
                  <Link href={`/platform/tenants/${t.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-white/[0.02]">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-gray-800 dark:text-white/90">{t.designation}</span>
                      <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{t.email}</span>
                    </span>
                    <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">{fmtDate(t.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Paiements à traiter" action={{ href: "/platform/paiements", label: "Tous les paiements" }}>
          {d.toProcess.length === 0 ? (
            <Empty>Rien à traiter. Tous les paiements sont à jour.</Empty>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {d.toProcess.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="min-w-0">
                    {p.tenantId ? (
                      <Link href={`/platform/tenants/${p.tenantId}`} className="block truncate text-sm font-medium text-gray-800 hover:underline dark:text-white/90">{p.tenant}</Link>
                    ) : (
                      <span className="block truncate text-sm font-medium text-gray-800 dark:text-white/90">{p.tenant}</span>
                    )}
                    <span className="block text-xs text-gray-500 dark:text-gray-400">{p.amount} {p.currency} · {fmtDate(p.date)}</span>
                  </span>
                  <Badge size="sm" color={p.status === "FAILED" ? "error" : "warning"}>{p.status === "FAILED" ? "Échoué" : "En attente"}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Prochains événements" action={{ href: "/platform/evenements", label: "Gérer" }}>
          {d.upcomingEvents.length === 0 ? (
            <Empty>Aucun événement à venir.</Empty>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {d.upcomingEvents.map((e) => (
                <li key={e.id}>
                  <Link href={`/platform/evenements/${e.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                    <span className="truncate text-sm font-medium text-gray-800 dark:text-white/90">{e.title}</span>
                    <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">{fmtDate(e.startsAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Codes promo" action={{ href: "/platform/promos", label: "Gérer" }}>
          <div className="px-5 py-6">
            <p className="text-3xl font-bold text-gray-800 dark:text-white/90">{d.activePromos}</p>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {d.activePromos === 0 ? "Aucun code promo en cours." : `code${d.activePromos > 1 ? "s" : ""} promo en cours de validité.`}
            </p>
          </div>
        </Section>
      </div>

      <Section title="Meilleurs parrains">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="border-b border-gray-100 dark:border-gray-800">
              <TableRow>
                {["Entreprise", "Code", "Filleuls inscrits", "Filleuls payants"].map((h) => (
                  <TableCell key={h} isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500">{h}</TableCell>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
              {overview.topReferrers.length === 0 && (
                <TableRow>
                  <TableCell className="px-5 py-6 text-sm text-gray-500">Aucun parrainage pour le moment.</TableCell>
                </TableRow>
              )}
              {overview.topReferrers.map((r) => (
                <TableRow key={`${r.tenant}-${r.code}`}>
                  <TableCell className="px-5 py-3 text-sm font-medium text-gray-800 dark:text-white/90">{r.tenant}</TableCell>
                  <TableCell className="px-5 py-3 font-mono text-xs text-gray-500">{r.code ?? "-"}</TableCell>
                  <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-300">{r.total}</TableCell>
                  <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-300">{r.paid}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>
    </div>
  );
}
