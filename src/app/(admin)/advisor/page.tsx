import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getTenantSession } from "@/lib/auth/require-tenant";
import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";
import { Tenant } from "@/lib/models/User";
import Link from "next/link";
import { Empty, PageHeader, Panel, cx, pillButton } from "@/components/console/ui";
import { ChatIcon, LockIcon } from "@/icons";
import AdvisorClient from "./AdvisorClient";

/**
 * Interrupteur de la fonctionnalité Conseiller IA.
 * false : la page affiche « Bientôt disponible » (aucun bouton « Générer », aucun crédit).
 * true : réactive la page complète (AdvisorClient et les actions serveur sont conservés).
 */
const ADVISOR_ENABLED = false;

const CRUMBS = [{ label: "Tableau de bord", href: "/dashboard" }, { label: "Bilan" }, { label: "Conseiller" }];
const SUBTITLE = "Posez vos questions commerciales et obtenez des recommandations tirées de vos propres chiffres.";

export const metadata: Metadata = {
  title: "Conseiller | ELMES-TEKA",
  description: "Assistant IA pour entrepreneurs congolais",
};

export default async function AdvisorPage() {
  await redirectIfNoSubscription();
  const session = await getTenantSession();
  if (!session) redirect("/signin");

  if (!ADVISOR_ENABLED) {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        <PageHeader crumbs={CRUMBS} title="Conseiller" subtitle={SUBTITLE} />
        <Panel index={1}>
          <Empty
            icon={<ChatIcon />}
            title="Bientôt disponible"
            hint="Le Conseiller n'est pas encore ouvert. Vos analyses restent disponibles dans la page Analyses."
            action={<Link href="/intelligence" className={cx(pillButton.primary, "pl-5")}>Voir les analyses</Link>}
          />
        </Panel>
      </div>
    );
  }

  await connectToDb();

  // Résoudre l'exercice actif Premium
  const tenantDoc = await Tenant.findById(session.tenantId)
    .select("activeAnneeId")
    .lean();

  let activeAnnee = null;

  if (tenantDoc?.activeAnneeId) {
    activeAnnee = await Annee.findOne({
      _id: tenantDoc.activeAnneeId,
      tenantId: session.tenantId,
      plan: "PREMIUM",
      status: "ACTIVE",
    })
      .select("_id debut fin aiCredits")
      .lean();
  }

  if (!activeAnnee) {
    // Fallback : dernier exercice ACTIVE+PAID Premium
    activeAnnee = await Annee.findOne({
      tenantId: session.tenantId,
      plan: "PREMIUM",
      status: "ACTIVE",
      "provider.status": "PAID",
    })
      .select("_id debut fin aiCredits")
      .sort({ fin: -1 })
      .lean();
  }

  if (!activeAnnee) {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        <PageHeader crumbs={CRUMBS} title="Conseiller" subtitle={SUBTITLE} />
        <Panel index={1}>
          <Empty
            icon={<LockIcon />}
            title="Fonctionnalité Premium"
            hint="Le Conseiller IA est disponible avec le pack Premium. Activez un exercice Premium pour y accéder."
            action={<Link href="/annees" className={cx(pillButton.primary, "pl-5")}>Voir les exercices</Link>}
          />
        </Panel>
      </div>
    );
  }

  const credits = activeAnnee.aiCredits ?? { total: 0, used: 0 };

  return (
    <AdvisorClient
      anneeId={activeAnnee._id.toString()}
      creditsTotal={credits.total}
      creditsUsed={credits.used}
    />
  );
}
