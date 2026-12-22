import FinancingShare from "@/lib/models/FinancingShare";
import PartnerAgent from "@/lib/models/PartnerAgent";
import { loadPartnerShares, type PartnerShareRow } from "@/lib/partners/portal-data";
import { allowedTargets, resolveStage, type Approval, type MeetingMode, type MissionStage } from "@/lib/partners/missions";
import connectToDb from "@/lib/utils/db";

/* Lectures du suivi partenaire. Le partnerId doit venir de la session, jamais d'un appel client. */

export interface AgentRow { id: string; fullName: string; phone: string; email: string; active: boolean; missions: number }

export interface MissionRow extends PartnerShareRow {
  stage: MissionStage;
  targets: MissionStage[];
  rendezVous: { at: string; mode: MeetingMode; place: string; note: string } | null;
  approval: Approval | null;
  agentId: string | null;
  agentName: string | null;
  history: { at: string; by: string; label: string; note: string }[];
}

export async function loadPartnerAgents(partnerId: string): Promise<AgentRow[]> {
  await connectToDb();
  const [agents, shares] = await Promise.all([
    PartnerAgent.find({ partnerId }).sort({ fullName: 1 }).limit(200).lean(),
    FinancingShare.find({ partnerId, agentId: { $ne: null } }).select("agentId status stage expiresAt revokedAt").lean(),
  ]);
  const now = new Date();
  const open = shares.filter((s) => resolveStage(s, now) !== "CLOS").map((s) => String(s.agentId));
  return agents.map((a) => ({
    id: a._id.toString(),
    fullName: a.fullName,
    phone: a.phone ?? "",
    email: a.email ?? "",
    active: a.active,
    missions: open.filter((id) => id === a._id.toString()).length,
  }));
}

export async function loadPartnerMissions(partnerId: string): Promise<MissionRow[]> {
  const rows = await loadPartnerShares(partnerId);
  const [docs, agents] = await Promise.all([
    FinancingShare.find({ partnerId, _id: { $in: rows.map((r) => r.id) } }).select("status stage expiresAt revokedAt rendezVous approval agentId history").lean(),
    PartnerAgent.find({ partnerId }).select("fullName").lean(),
  ]);
  const byId = new Map(docs.map((d) => [d._id.toString(), d]));
  const nameOf = new Map(agents.map((a) => [a._id.toString(), a.fullName]));
  const now = new Date();
  return rows.flatMap((row) => {
    const d = byId.get(row.id);
    if (!d) return [];
    const rv = d.rendezVous;
    const a = d.approval;
    const agentId = d.agentId ? d.agentId.toString() : null;
    return [{
      ...row,
      stage: resolveStage(d, now),
      targets: [...allowedTargets(d, now)],
      rendezVous: rv ? { at: rv.at.toISOString(), mode: rv.mode, place: rv.place, note: rv.note ?? "" } : null,
      approval: a ? { amount: a.amount, currency: a.currency, durationMonths: a.durationMonths, note: a.note ?? "" } : null,
      agentId,
      agentName: agentId ? nameOf.get(agentId) ?? null : null,
      history: (d.history ?? []).map((h) => ({ at: h.at.toISOString(), by: h.by, label: h.label, note: h.note ?? "" })).reverse(),
    }];
  });
}
