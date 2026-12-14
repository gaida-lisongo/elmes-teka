import { redirect } from "next/navigation";

import { getTenantSession } from "@/lib/auth/require-tenant";
import Annee from "@/lib/models/Annee";
import { Tenant } from "@/lib/models/User";
import { isPlan } from "@/lib/payments/plans";
import { isTenantActivity } from "@/lib/tenant/activity";
import OnboardingClient, { type PendingAnnee } from "./OnboardingClient";

export const metadata = {
  title: "Bienvenue | ELMES-TEKA",
};

export default async function OnboardingPage() {
  const session = await getTenantSession();
  /* Le layout admin a déjà exigé une connexion : un vendeur n'a pas d'onboarding. */
  if (!session) redirect("/dashboard");

  const [tenant, active, pending] = await Promise.all([
    Tenant.findById(session.tenantId).select("telephone preferredPlan activity").lean(),
    Annee.exists({ tenantId: session.tenantId, status: "ACTIVE" }),
    Annee.findOne({ tenantId: session.tenantId, status: "PENDING" })
      .sort({ createdAt: -1 })
      .select("plan debut fin provider")
      .lean(),
  ]);

  /* Déjà un exercice actif : l'onboarding est terminé. */
  if (active) redirect("/dashboard");

  let pendingAnnee: PendingAnnee | null = null;
  if (pending) {
    const provider = pending.provider;
    pendingAnnee = {
      id: pending._id.toString(),
      plan: isPlan(pending.plan) ? pending.plan : "STARTER",
      year: pending.debut.getFullYear(),
      amount: provider?.amount ?? 0,
      currency: provider?.currency === "CDF" ? "CDF" : "USD",
      status: provider?.status === "FAILED" ? "FAILED" : "PENDING",
      message: provider?.message ?? "",
    };
  }

  return (
    <OnboardingClient
      initialPlan={isPlan(tenant?.preferredPlan) ? tenant.preferredPlan : "STARTER"}
      initialActivity={isTenantActivity(tenant?.activity) ? tenant.activity : ""}
      defaultPhone={tenant?.telephone ?? ""}
      pendingAnnee={pendingAnnee}
    />
  );
}
