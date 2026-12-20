import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/lib/auth/session";
import { getTenantSession } from "@/lib/auth/require-tenant";
import {
  FILLEUL_REDUCTION,
  PARRAIN_MAX_REDUCTION,
  PARRAIN_REDUCTION_PER_STEP,
  PARRAIN_STEP,
  getReferralSummary,
} from "@/lib/payments/pricing";
import { PLANS } from "@/lib/payments/plans";
import { getSubscriptionState } from "@/lib/payments/subscription-access";
import { appOrigin } from "@/lib/utils/app-url";
import ProfileClient from "./ProfileClient";

export const metadata: Metadata = {
  title: "Profil | ELMES-TEKA",
  description: "Gérer votre profil ELMES-TEKA",
};

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) redirect("/signin");

  // Parrainage et plan : réservés au gestionnaire (tenant). Le tenantId vient de la session, jamais du client.
  const tenantSession = session.accountType === "TENANT" ? await getTenantSession() : null;
  const [referral, subscription] = tenantSession
    ? await Promise.all([
        getReferralSummary(tenantSession.tenantId, await appOrigin()).catch(() => null),
        getSubscriptionState(tenantSession.tenantId).catch(() => null),
      ])
    : [null, null];

  return (
    <ProfileClient
      referral={referral}
      planName={subscription?.active && subscription.plan ? PLANS[subscription.plan].name : null}
      rules={{
        step: PARRAIN_STEP,
        perStep: PARRAIN_REDUCTION_PER_STEP,
        max: PARRAIN_MAX_REDUCTION,
        filleul: FILLEUL_REDUCTION,
      }}
    />
  );
}
