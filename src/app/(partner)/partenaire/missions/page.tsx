import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getPartnerSession } from "@/lib/auth/partner-session";
import { loadPartnerAgents, loadPartnerMissions } from "@/lib/partners/missions-data";
import MissionsClient from "./MissionsClient";

export const metadata: Metadata = { title: "Missions | Espace partenaire" };
export const dynamic = "force-dynamic";

export default async function PartnerMissionsPage() {
  const session = await getPartnerSession();
  if (!session) redirect("/signin");
  const [missions, agents] = await Promise.all([loadPartnerMissions(session.partnerId), loadPartnerAgents(session.partnerId)]);
  return <MissionsClient missions={missions} agents={agents} />;
}
