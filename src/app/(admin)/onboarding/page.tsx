import { redirect } from "next/navigation";

import { getTenantSession } from "@/lib/auth/require-tenant";
import Annee from "@/lib/models/Annee";
import { Tenant } from "@/lib/models/User";
import { isPlan } from "@/lib/payments/plans";
import OnboardingClient from "./OnboardingClient";

export const metadata = {
  title: "Bienvenue | ELMES-TEKA",
};

export default async function OnboardingPage() {
  const session = await getTenantSession();
  /* Le layout admin a déjà exigé une connexion : un vendeur n'a pas d'onboarding. */
  if (!session) redirect("/dashboard");

  /* Le numéro de l'inscription pré-remplit le Mobile Money ; un exercice déjà
     en attente est signalé pour éviter un doublon bloqué. */
  const [tenant, pending] = await Promise.all([
    Tenant.findById(session.tenantId).select("telephone preferredPlan").lean(),
    Annee.exists({ tenantId: session.tenantId, status: "PENDING" }),
  ]);

  return (
    <OnboardingClient
      initialPlan={isPlan(tenant?.preferredPlan) ? tenant.preferredPlan : "BUSINESS"}
      defaultPhone={tenant?.telephone ?? ""}
      hasPendingAnnee={Boolean(pending)}
    />
  );
}
