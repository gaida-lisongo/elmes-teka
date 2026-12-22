import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getPartnerSession } from "@/lib/auth/partner-session";
import { loadPartnerAgents } from "@/lib/partners/missions-data";
import AgentsClient from "./AgentsClient";

export const metadata: Metadata = { title: "Agents superviseurs | Espace partenaire" };
export const dynamic = "force-dynamic";

export default async function PartnerAgentsPage() {
  const session = await getPartnerSession();
  if (!session) redirect("/signin");
  return <AgentsClient agents={await loadPartnerAgents(session.partnerId)} />;
}
