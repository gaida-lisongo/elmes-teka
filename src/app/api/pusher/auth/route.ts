import { NextResponse } from "next/server";
import { Types } from "mongoose";
import Pusher from "pusher";
import { getSession } from "@/lib/auth/session";
import { getPlatformAdmin } from "@/lib/auth/platform-admin";
import { getPartnerSession } from "@/lib/auth/partner-session";
import Store from "@/lib/models/Store";
import connectToDb from "@/lib/utils/db";

export async function POST(request: Request) {
  const form = await request.formData();
  const socketId = String(form.get("socket_id") ?? "");
  const channelName = String(form.get("channel_name") ?? "");

  // Canaux de la console admin (tickets) : réservés à un administrateur plateforme authentifié.
  if (channelName === "private-admin-tickets" || channelName.startsWith("private-ticket-")) {
    if (!(await getPlatformAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const pusher = new Pusher({ appId: process.env.PUSHER_APP_ID!, key: process.env.PUSHER_KEY!, secret: process.env.PUSHER_SECRET!, cluster: process.env.PUSHER_CLUSTER!, useTLS: true });
    return NextResponse.json(pusher.authorizeChannel(socketId, channelName));
  }

  // Canal d'un partenaire : seul le partenaire connecté (session dédiée, compte et institution actifs) peut s'abonner au sien.
  if (channelName.startsWith("private-partner-")) {
    const partner = await getPartnerSession();
    if (!partner || channelName !== `private-partner-${partner.partnerId}`) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const pusher = new Pusher({ appId: process.env.PUSHER_APP_ID!, key: process.env.PUSHER_KEY!, secret: process.env.PUSHER_SECRET!, cluster: process.env.PUSHER_CLUSTER!, useTLS: true });
    return NextResponse.json(pusher.authorizeChannel(socketId, channelName));
  }

  const session = await getSession();
  if (!session?.tenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (session.accountType === "SALER") {
    // Un vendeur ne peut s'abonner qu'au canal de SA boutique (storeId lu dans la session signée).
    if (!session.storeId || channelName !== `private-store-${session.storeId}`) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  } else if (channelName.startsWith("private-store-")) {
    // Un patron peut écouter les boutiques de son tenant : on vérifie l'appartenance en base.
    const storeId = channelName.slice("private-store-".length);
    if (!Types.ObjectId.isValid(storeId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    await connectToDb();
    const owned = await Store.exists({ _id: storeId, tenantId: session.tenantId });
    if (!owned) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  } else if (!channelName.startsWith(`private-tenant-${session.tenantId}-`)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const pusher = new Pusher({ appId: process.env.PUSHER_APP_ID!, key: process.env.PUSHER_KEY!, secret: process.env.PUSHER_SECRET!, cluster: process.env.PUSHER_CLUSTER!, useTLS: true });
  return NextResponse.json(pusher.authorizeChannel(socketId, channelName));
}
