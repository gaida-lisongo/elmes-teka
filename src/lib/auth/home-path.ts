import { getAdminShellAccount } from "@/lib/auth/admin-shell";
import { getPartnerSession } from "@/lib/auth/partner-session";
import Annee from "@/lib/models/Annee";
import { Tenant } from "@/lib/models/User";

/**
 * Espace du visiteur déjà connecté, ou null sans session valide.
 * Même règle que la redirection renvoyée après connexion (authenticateUser) : partenaire sur
 * /partenaire ; patron sur /onboarding tant que la configuration n'est pas terminée et
 * qu'aucun exercice payé n'existe ; vendeur et autres patrons sur /dashboard.
 */
export async function getHomePath(): Promise<"/dashboard" | "/onboarding" | "/partenaire" | null> {
  const shell = await getAdminShellAccount();

  if (!shell) {
    return (await getPartnerSession()) ? "/partenaire" : null;
  }

  const { type, tenantId } = shell.account;
  if (type !== "TENANT" || !tenantId) return "/dashboard";

  const [done, paid] = await Promise.all([
    Tenant.exists({ _id: tenantId, onboardingCompletedAt: { $ne: null } }),
    Annee.exists({ tenantId, status: "ACTIVE", "provider.status": "PAID" }),
  ]);
  return done || paid ? "/dashboard" : "/onboarding";
}
