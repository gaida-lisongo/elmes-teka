import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";

import { checkAdvisorAccess } from "@/lib/advisor/access";
import { isAdvisorConfigured } from "@/lib/advisor/llm";
import { ADVISOR_ROLES } from "@/lib/advisor/roles";
import { Empty, PageHeader, Panel, cx, pillButton } from "@/components/console/ui";
import { ChatIcon, LockIcon } from "@/icons";
import AdvisorClient from "./AdvisorClient";

const CRUMBS = [{ label: "Tableau de bord", href: "/dashboard" }, { label: "Bilan" }, { label: "Conseiller" }];
const SUBTITLE = "Marketing, finance et vente : des conseils chiffrés tirés de vos propres données.";

export const metadata: Metadata = {
  title: "Conseiller | ELMES-TEKA",
  description: "Conseiller IA du commerçant : marketing, financier, commercial",
};

export default async function AdvisorPage() {
  await redirectIfNoSubscription();
  const access = await checkAdvisorAccess();
  if (!access.ok && access.code === "auth") redirect("/signin");

  /* Autre pack que Premium : invitation, aucun appel au modèle. */
  if (!access.ok) {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        <PageHeader crumbs={CRUMBS} title="Conseiller" subtitle={SUBTITLE} />
        <Panel index={1}>
          <Empty
            icon={<LockIcon />}
            title="Fonctionnalité Premium"
            hint="Le Conseiller (marketing, financier, commercial) est réservé au pack Premium. Passez en Premium pour y accéder."
            action={<Link href="/annees" className={cx(pillButton.primary, "pl-5")}>Passer en Premium</Link>}
          />
        </Panel>
      </div>
    );
  }

  if (!isAdvisorConfigured()) {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        <PageHeader crumbs={CRUMBS} title="Conseiller" subtitle={SUBTITLE} />
        <Panel index={1}>
          <Empty
            icon={<ChatIcon />}
            title="Conseiller non configuré"
            hint="Le service d'IA n'est pas encore activé sur ce serveur. Vos analyses restent disponibles dans la page Analyses."
            action={<Link href="/intelligence" className={cx(pillButton.primary, "pl-5")}>Voir les analyses</Link>}
          />
        </Panel>
      </div>
    );
  }

  return (
    <AdvisorClient
      anneeId={access.anneeId}
      creditsTotal={access.credits.total}
      creditsUsed={access.credits.used}
      roles={ADVISOR_ROLES.map((r) => ({ id: r.id, label: r.label, description: r.description, suggestions: [...r.suggestions] }))}
    />
  );
}
