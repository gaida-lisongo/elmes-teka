/**
 * POST /api/admin/sync-indexes
 *
 * Crée dans MongoDB les index déclarés dans les schémas Mongoose qui n'existent pas encore.
 * En production, autoIndex est désactivé (voir src/lib/utils/db.ts) : lancer cette route
 * après tout déploiement qui ajoute ou modifie un index. Ne supprime jamais d'index.
 * Réservé à l'administrateur de la plateforme.
 */
import mongoose from "mongoose";
import { NextResponse } from "next/server";

import { getPlatformAdmin } from "@/lib/auth/platform-admin";
import connectToDb from "@/lib/utils/db";

// Enregistre tous les modèles auprès de Mongoose.
import "@/lib/models/AdminMagicLink";
import "@/lib/models/Annee";
import "@/lib/models/Commande";
import "@/lib/models/Creance";
import "@/lib/models/Customer";
import "@/lib/models/Depense";
import "@/lib/models/Dette";
import "@/lib/models/Event";
import "@/lib/models/EventRequest";
import "@/lib/models/Fonds";
import "@/lib/models/Immobilisation";
import "@/lib/models/Liquidite";
import "@/lib/models/PlatformPromo";
import "@/lib/models/Product";
import "@/lib/models/Promotion";
import "@/lib/models/Stock";
import "@/lib/models/Store";
import "@/lib/models/SupplyRequest";
import "@/lib/models/User";

export const dynamic = "force-dynamic";

export async function POST() {
  if (!(await getPlatformAdmin())) {
    return NextResponse.json({ error: "Accès réservé à l'administrateur de la plateforme." }, { status: 401 });
  }

  await connectToDb();
  const results: Array<{ model: string; ok: boolean; error?: string }> = [];
  for (const [name, model] of Object.entries(mongoose.models)) {
    try {
      await model.createIndexes();
      results.push({ model: name, ok: true });
    } catch (error) {
      results.push({ model: name, ok: false, error: error instanceof Error ? error.message : "Erreur inconnue" });
    }
  }

  const failed = results.filter((result) => !result.ok);
  return NextResponse.json({ success: failed.length === 0, results }, { status: failed.length ? 207 : 200 });
}
