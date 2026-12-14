/** Types d'activité d'un tenant (liste fermée, partagée client/serveur). */
export const TENANT_ACTIVITIES = ["COMMERCE", "SERVICE", "MIXTE"] as const;
export type TenantActivity = (typeof TENANT_ACTIVITIES)[number];

export function isTenantActivity(value: unknown): value is TenantActivity {
  return typeof value === "string" && (TENANT_ACTIVITIES as readonly string[]).includes(value);
}
