import { redirect } from "next/navigation";
import { Types } from "mongoose";
import Annee from "@/lib/models/Annee";
import connectToDb from "@/lib/utils/db";
import { getAdminShellAccount } from "@/lib/auth/admin-shell";
import { isPlan, type Plan } from "./plans";

export interface SubscriptionState {
  active: boolean;
  plan: Plan | null;
  anneeId: string | null;
  slug: string | null;
}

const PLAN_RANK: Record<Plan, number> = { STARTER: 1, BUSINESS: 2, PREMIUM: 3 };
export const SUBSCRIPTION_REQUIRED_MESSAGE = "Choisissez un plan et réglez votre exercice pour utiliser cette fonction.";

/**
 * Abonnement valide du tenant : exercice ACTIVE, paiement PAID, période en cours.
 * Même critère que entitlements.ts et store-access.ts. Si plusieurs exercices se chevauchent, le plan le plus élevé l'emporte.
 */
export async function getSubscriptionState(tenantId: string): Promise<SubscriptionState> {
  const none: SubscriptionState = { active: false, plan: null, anneeId: null, slug: null };
  if (!Types.ObjectId.isValid(tenantId)) return none;
  await connectToDb();
  const now = new Date();
  const annees = await Annee.find({ tenantId, status: "ACTIVE", "provider.status": "PAID", debut: { $lte: now }, fin: { $gt: now } })
    .select("_id plan slug").lean();
  if (annees.length === 0) return none;
  const best = annees.reduce((a, b) => {
    const pa = isPlan(a.plan) ? PLAN_RANK[a.plan] : 1;
    const pb = isPlan(b.plan) ? PLAN_RANK[b.plan] : 1;
    return pb > pa ? b : a;
  });
  return { active: true, plan: (isPlan(best.plan) ? best.plan : "STARTER") as Plan, anneeId: best._id.toString(), slug: best.slug ?? null };
}

/** Garde des Server Actions : lance une erreur claire sans abonnement valide. */
export async function requirePaidSubscription(tenantId: string): Promise<SubscriptionState> {
  const state = await getSubscriptionState(tenantId);
  if (!state.active) throw new Error(SUBSCRIPTION_REQUIRED_MESSAGE);
  return state;
}

/** Garde des layouts/pages : redirige vers le tableau de bord (choix du plan) sans abonnement valide. */
export async function redirectIfNoSubscription(): Promise<SubscriptionState> {
  const shell = await getAdminShellAccount();
  if (!shell) redirect("/signin");
  const state = await getSubscriptionState(shell.account.tenantId ?? "");
  if (!state.active) redirect("/dashboard");
  return state;
}
