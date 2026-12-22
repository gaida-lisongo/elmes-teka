import { redirect } from "next/navigation";

import { getTenantSession } from "@/lib/auth/require-tenant";
import { PLANS } from "@/lib/payments/plans";
import Annee from "@/lib/models/Annee";
import Product from "@/lib/models/Product";
import { Saler, Tenant } from "@/lib/models/User";
import { isTenantActivity } from "@/lib/tenant/activity";
import OnboardingClient from "./OnboardingClient";

export const metadata = {
  title: "Bienvenue | ELMES-TEKA",
};

export default async function OnboardingPage() {
  const session = await getTenantSession();
  /* Le layout admin a déjà exigé une connexion : un vendeur n'a pas d'onboarding. */
  if (!session) redirect("/dashboard");
  const tenantId = session.tenantId;

  const [tenant, paid, products, salers] = await Promise.all([
    Tenant.findById(tenantId).select("activity onboardingCompletedAt").lean(),
    Annee.exists({ tenantId, status: "ACTIVE", "provider.status": "PAID" }),
    Product.find({ tenantId, status: { $ne: "ARCHIVED" } }).select("designation categorie").sort({ createdAt: 1 }).lean(),
    Saler.find({ tenantId }).select("userId").populate("userId", "pseudo").sort({ createdAt: 1 }).lean(),
  ]);

  /* Configuration déjà terminée, ou abonnement payé (comptes existants) : direct au tableau de bord. */
  if (tenant?.onboardingCompletedAt || paid) redirect("/dashboard");

  const activity = isTenantActivity(tenant?.activity) ? tenant.activity : "";

  return (
    <OnboardingClient
      startingPriceUsd={Math.min(...Object.values(PLANS).map((p) => p.annualUsd))}
      initialActivity={activity}
      initialProducts={products.map((p) => ({ id: p._id.toString(), designation: p.designation, categorie: p.categorie }))}
      initialAgents={salers.map((a) => {
        const user = a.userId as unknown as { pseudo?: string } | null;
        return {
          id: a._id.toString(),
          pseudo: user?.pseudo ?? "Agent",
        };
      })}
    />
  );
}
