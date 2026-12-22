import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Empty, PageHeader, Panel, pillButton } from "@/components/console/ui";
import { LockIcon } from "@/icons";
import { getPartnerSession } from "@/lib/auth/partner-session";
import { parseRate } from "@/lib/credit/dossier";
import { loadSharedDossier } from "@/lib/partners/shared-dossier";
import { canExportPdf } from "@/lib/partners/sharing";
import PartnerDossierView from "./PartnerDossierView";

export const metadata: Metadata = { title: "Dossier partagé | Espace partenaire" };
export const dynamic = "force-dynamic";

/*
 * Consultation en lecture seule. Chaque chargement repasse par `loadSharedDossier` : session partenaire,
 * consentement accepté / non révoqué / non expiré pour ce partenaire, ce tenant et cet exercice, puis écriture au journal.
 * Seuls la devise d'analyse et le taux (?currency=, ?rate=) viennent de l'adresse ; jamais le tenant.
 */
export default async function SharedDossierPage({
  params,
  searchParams,
}: {
  params: Promise<{ shareId: string; anneeId: string }>;
  searchParams: Promise<{ currency?: string; rate?: string }>;
}) {
  const session = await getPartnerSession();
  if (!session) redirect("/signin");
  const [{ shareId, anneeId }, sp] = await Promise.all([params, searchParams]);
  const currency = sp.currency === "CDF" ? "CDF" : "USD";
  const usdCdfRate = parseRate(sp.rate);
  const result = await loadSharedDossier(session, shareId, anneeId, { currency, usdCdfRate });

  if (!result.ok) {
    return (
      <div className="space-y-5">
        <PageHeader crumbs={[{ label: "Espace partenaire", href: "/partenaire" }, { label: "Dossiers partagés", href: "/partenaire/dossiers" }, { label: "Accès refusé" }]} title="Dossier indisponible" />
        <Panel>
          <Empty
            icon={<LockIcon />}
            title={result.message}
            hint="Seuls les dossiers dont le commerçant a accepté le partage, pour la durée et les exercices choisis, sont consultables."
            action={<Link href="/partenaire/dossiers" className={`${pillButton.primary} !pl-5`}>Retour aux dossiers</Link>}
          />
        </Panel>
      </div>
    );
  }

  return (
    <PartnerDossierView
      dossier={result.dossier}
      scopes={result.scopes}
      tenantName={result.tenantName}
      anneeLabel={result.annee.label}
      expiresAt={result.expiresAt}
      shareId={shareId}
      anneeId={anneeId}
      rate={usdCdfRate}
      canExport={canExportPdf(result.scopes)}
    />
  );
}
