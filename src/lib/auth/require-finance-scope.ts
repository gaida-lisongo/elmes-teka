import { getSession } from "@/lib/auth/session";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import { requireSalerSession } from "@/lib/auth/require-saler";

/**
 * Périmètre des pages Argent ouvertes au patron ET au vendeur (liquidités, créances, dettes).
 * - TENANT : toutes ses boutiques (`storeId` null : la boutique demandée est vérifiée ensuite).
 * - SALER : UNIQUEMENT sa boutique ; `storeId` vient de la session et remplace toute boutique
 *   envoyée par le client. tenantId vient toujours de la session.
 */
export interface FinanceScope {
  accountType: "TENANT" | "SALER";
  userId: string;
  tenantId: string;
  /** Boutique imposée (vendeur), sinon null. */
  storeId: string | null;
}

export async function requireFinanceScope(): Promise<FinanceScope> {
  const session = await getSession();
  if (session?.accountType === "SALER") {
    const saler = await requireSalerSession();
    return { accountType: "SALER", userId: saler.userId, tenantId: saler.tenantId, storeId: saler.storeId };
  }
  const tenant = await requireTenantSession();
  return { accountType: "TENANT", userId: tenant.userId, tenantId: tenant.tenantId, storeId: null };
}
