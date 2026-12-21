import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getPartnerSession } from "@/lib/auth/partner-session";
import { loadPartnerShares } from "@/lib/partners/portal-data";
import RequestsClient from "./RequestsClient";

export const metadata: Metadata = { title: "Demandes | Espace partenaire" };
export const dynamic = "force-dynamic";

export default async function PartnerRequestsPage() {
  const session = await getPartnerSession();
  if (!session) redirect("/signin");
  const shares = await loadPartnerShares(session.partnerId);
  return <RequestsClient shares={shares} />;
}
