/**
 * POST /api/admin/activate-premium  { "tenantId": "<id>" }
 *
 * Active le plan PREMIUM sur tous les exercices ACTIVE du tenant désigné, avec 100 crédits IA
 * pour ceux qui n'en ont pas encore (les crédits existants sont conservés).
 * Réservé à l'administrateur plateforme (lien magique) ; le tenant cible est vérifié en base.
 */
import { NextResponse } from "next/server";
import { Types } from "mongoose";

import { getPlatformAdmin } from "@/lib/auth/platform-admin";
import connectToDb from "@/lib/utils/db";
import { Tenant } from "@/lib/models/User";
import Annee from "@/lib/models/Annee";
import { grantPremiumCredits } from "@/lib/payments/flexpay-results";

export async function POST(request: Request) {
  if (!(await getPlatformAdmin())) {
    return NextResponse.json({ error: "Accès réservé à l'administrateur" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { tenantId?: unknown };
  if (typeof body.tenantId !== "string" || !Types.ObjectId.isValid(body.tenantId)) {
    return NextResponse.json({ error: "tenantId requis" }, { status: 400 });
  }

  await connectToDb();
  const tenant = await Tenant.findById(body.tenantId).select("_id").lean();
  if (!tenant) {
    return NextResponse.json({ error: "Tenant introuvable" }, { status: 404 });
  }

  const result = await Annee.updateMany(
    { tenantId: tenant._id, status: "ACTIVE" },
    { $set: { plan: "PREMIUM" } },
  );
  await grantPremiumCredits({ tenantId: tenant._id, status: "ACTIVE" });

  await Tenant.updateOne({ _id: tenant._id }, { $set: { preferredPlan: "PREMIUM" } });

  return NextResponse.json({
    ok: true,
    modifiedAnnees: result.modifiedCount,
    message: `${result.modifiedCount} exercice(s) passé(s) en PREMIUM avec leurs crédits IA.`,
  });
}
