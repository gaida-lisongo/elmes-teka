export const PLANS = {
  STARTER: { name: "Starter", annualUsd: 100, features: ["Ventes, factures et stocks", "Clients, créances et dettes", "Dépenses, entrées et sorties d'argent", "Une boutique"] },
  BUSINESS: { name: "Business", annualUsd: 170, features: ["Toutes les fonctions Starter", "Jusqu'à 5 boutiques", "Analyses et exports Excel", "Dossier de financement"] },
  PREMIUM: { name: "Premium", annualUsd: 200, features: ["Toutes les fonctions Business", "Boutiques illimitées", "Le Conseiller, avec 100 crédits à l'activation"] },
} as const;
export type Plan = keyof typeof PLANS;
export const PLAN_KEYS = Object.keys(PLANS) as Plan[];
/** Packs d'un code promo : liste vide ou absente (anciens codes) = tous les packs. */
export function promoCoversPlan(plans: readonly Plan[] | null | undefined, plan: Plan): boolean {
  return !plans?.length || plans.includes(plan);
}
/** « le pack Starter », « les packs Starter et Business », ou null si le code vaut pour tous. */
export function promoPlansLabel(plans: readonly Plan[] | null | undefined): string | null {
  const names = PLAN_KEYS.filter((key) => plans?.includes(key)).map((key) => PLANS[key].name);
  if (!names.length || names.length === PLAN_KEYS.length) return null;
  return names.length === 1 ? `le pack ${names[0]}` : `les packs ${names.join(" et ")}`;
}
/** Recharges de crédits du Conseiller : seul barème, le serveur y lit le montant à prélever. */
export const RECHARGE_PACKS = {
  "50cr": { credits: 50, usd: 2 },
  "200cr": { credits: 200, usd: 6 },
  "500cr": { credits: 500, usd: 12 },
} as const;
export type RechargePack = keyof typeof RECHARGE_PACKS;
export function isPlan(value: unknown): value is Plan {
  return typeof value === "string" && Object.hasOwn(PLANS, value);
}
export function upgradePrice(current: Plan, target: Plan, start: Date, end: Date, now = new Date()) {
  const difference = PLANS[target].annualUsd - PLANS[current].annualUsd;
  if (difference <= 0) throw new Error("Choisissez une formule supérieure.");
  const duration = end.getTime() - start.getTime();
  if (![duration, now.getTime(), start.getTime(), end.getTime()].every(Number.isFinite) || duration <= 0 || now >= end) throw new Error("Abonnement expiré.");
  if (now < start) throw new Error("Cet exercice n’a pas encore commencé.");
  const fraction = (end.getTime() - now.getTime()) / duration;
  return Math.round(difference * fraction * 100) / 100;
}

export type SubscriptionFeature = "advancedReports" | "multiStore" | "ai";
export const PLAN_FEATURES: Record<Plan, Readonly<Record<SubscriptionFeature, boolean>>> = {
  STARTER: { advancedReports: false, multiStore: false, ai: false },
  BUSINESS: { advancedReports: true, multiStore: true, ai: false },
  PREMIUM: { advancedReports: true, multiStore: true, ai: true },
};
export function hasPlanFeature(plan: unknown, feature: SubscriptionFeature): boolean {
  return isPlan(plan) && PLAN_FEATURES[plan][feature];
}

/** Nombre maximal de boutiques actives par formule (null : illimité). */
export const PLAN_STORE_LIMITS: Record<Plan, number | null> = {
  STARTER: 1,
  BUSINESS: 5,
  PREMIUM: null,
};
