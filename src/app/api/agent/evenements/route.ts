import { NextRequest, NextResponse } from "next/server";

import { verifyAgentKey } from "@/lib/agent/auth";
import { getAdminEvent, getAdminEvents } from "@/lib/events/data";

// Lecture seule pour l'agent (analyse des demandes, relances) : clé x-agent-key, jamais mis en cache.
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

/**
 * GET /api/agent/evenements            → événements et compteurs de demandes par statut
 * GET /api/agent/evenements?id={id}    → un événement et ses demandes
 * Le code d'invitation n'est pas renvoyé (il ouvre la page personnelle de l'invité) : seulement s'il existe.
 */
export async function GET(request: NextRequest) {
  if (!verifyAgentKey(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStore });

  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ ok: true, data: await getAdminEvents() }, { headers: noStore });

  const detail = await getAdminEvent(id);
  if (!detail) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
  return NextResponse.json(
    {
      ok: true,
      data: {
        event: detail.event,
        requests: detail.requests.map(({ inviteCode, ...r }) => ({ ...r, hasInviteCode: Boolean(inviteCode) })),
      },
    },
    { headers: noStore },
  );
}
