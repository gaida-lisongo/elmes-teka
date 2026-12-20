"use server";

import { Tenant } from "@/lib/models/User";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import { isTenantActivity } from "@/lib/tenant/activity";
import type { ActionResponse } from "@/actions/annees.actions";

/** Enregistre l'activité du tenant connecté (le tenant vient de la session, jamais du client). */
export async function saveTenantActivity(activity: string): Promise<ActionResponse<null>> {
  try {
    if (!isTenantActivity(activity)) {
      return { success: false, message: "Choisissez un type d'activité dans la liste." };
    }
    const { tenantId } = await requireTenantSession();
    await Tenant.updateOne({ _id: tenantId }, { $set: { activity } });
    return { success: true, message: "Activité enregistrée.", data: null };
  } catch {
    return { success: false, message: "Impossible d'enregistrer votre activité. Réessayez." };
  }
}

/** Marque la configuration initiale comme terminée (le tenant vient de la session). */
export async function completeOnboarding(): Promise<ActionResponse<null>> {
  try {
    const { tenantId } = await requireTenantSession();
    await Tenant.updateOne({ _id: tenantId, onboardingCompletedAt: null }, { $set: { onboardingCompletedAt: new Date() } });
    return { success: true, message: "Configuration terminée.", data: null };
  } catch {
    return { success: false, message: "Impossible de terminer la configuration. Réessayez." };
  }
}
