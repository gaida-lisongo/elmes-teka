import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getPartnerSession } from "@/lib/auth/partner-session";
import { loadPartnerShares } from "@/lib/partners/portal-data";
import RequestsClient from "./RequestsClient";

export const metadata: Metadata = { title: "Demandes | Espace partenaire" };
export const dynamic = "force-dynamic";

export default async function PartnerRequestsPage({ searchParams }: { searchParams: Promise<{ demande?: string }> }) {
  const session = await getPartnerSession();
  if (!session) redirect("/signin");
  const [shares, { demande }] = await Promise.all([loadPartnerShares(session.partnerId), searchParams]);
  // « ?demande= » ouvre la fiche depuis l'accueil ; seul un identifiant présent dans la liste de CE partenaire a un effet.
  return <RequestsClient shares={shares} initialSelectedId={demande ?? null} />;
}
