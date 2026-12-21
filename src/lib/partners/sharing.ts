import type { CreditDossier } from "@/lib/credit/analysis";

/*
 * Règle d'accès et consentement du partage de dossier (tenant → partenaire).
 * Module pur, sans Mongoose : importable côté client et testable seul (tests/partners).
 * La règle d'accès est appliquée côté serveur à CHAQUE lecture partenaire.
 */

/** Ce que le tenant peut partager. Jamais de données personnelles des clients finaux : elles ne font partie d'aucune portée. */
export const SHARE_SCOPES = ["RESUME", "RESULTATS", "BILAN", "RATIOS", "GARANTIES", "MENAGE", "SIMULATEUR"] as const;
export type ShareScope = (typeof SHARE_SCOPES)[number];

export const SHARE_SCOPE_LABELS: Record<ShareScope, { label: string; hint: string }> = {
  RESUME: { label: "Résumé, capacité et montant recommandé", hint: "Statut du dossier, capacité de remboursement, montant recommandé, signaux." },
  RESULTATS: { label: "Tableau de résultats", hint: "Chiffre d'affaires retenu, marge, charges et résultat d'exploitation." },
  BILAN: { label: "Bilan", hint: "Liquidités, créances, stock, immobilisations et dettes." },
  RATIOS: { label: "Ratios", hint: "Les ratios de gestion comparés aux seuils des institutions." },
  GARANTIES: { label: "Garanties", hint: "Garanties mobilisables et taux de couverture." },
  MENAGE: { label: "Dépenses du ménage", hint: "Charges du ménage déclarées et autres revenus. Sans ce point, la capacité reste visible mais le détail du ménage est masqué." },
  SIMULATEUR: { label: "Simulateur de crédit", hint: "Simulation d'échéancier et simulateur interactif." },
};

export const SHARE_STATUSES = ["EN_ATTENTE", "ACCEPTE", "REFUSE", "REVOQUE"] as const;
/** Statut affiché : EXPIRE se déduit de la date, il n'est jamais stocké. */
export type ShareStatus = (typeof SHARE_STATUSES)[number];
export type ShareDisplayStatus = ShareStatus | "EXPIRE";

export const SHARE_STATUS_LABELS: Record<ShareDisplayStatus, string> = {
  EN_ATTENTE: "En attente",
  ACCEPTE: "Acceptée",
  REFUSE: "Refusée",
  REVOQUE: "Révoquée",
  EXPIRE: "Expirée",
};

/** Durées de partage proposées au tenant (en mois). */
export const SHARE_DURATIONS_MONTHS = [1, 3, 6, 12] as const;
export const CONSENT_VERSION = "2026-12-v1";

export interface ShareLike {
  partnerId: string;
  tenantId: string;
  status: ShareStatus;
  anneeIds: string[];
  scopes: ShareScope[];
  /** Fin de validité fixée à l'acceptation ; null tant que la demande n'est pas acceptée. */
  expiresAt: Date | string | null;
  revokedAt?: Date | string | null;
}

export type AccessDenial = "PARTENAIRE_DIFFERENT" | "TENANT_DIFFERENT" | "NON_ACCEPTE" | "REVOQUE" | "EXPIRE" | "EXERCICE_NON_PARTAGE";
export type AccessDecision = { allowed: true; scopes: ShareScope[] } | { allowed: false; reason: AccessDenial };

const ts = (d: Date | string | null | undefined): number | null => {
  if (!d) return null;
  const t = new Date(d).getTime();
  return Number.isFinite(t) ? t : null;
};

export function resolveShareStatus(share: Pick<ShareLike, "status" | "expiresAt" | "revokedAt">, now: Date): ShareDisplayStatus {
  if (share.status === "REVOQUE" || ts(share.revokedAt) !== null) return "REVOQUE";
  if (share.status === "ACCEPTE") {
    const exp = ts(share.expiresAt);
    if (exp === null || exp <= now.getTime()) return "EXPIRE";
  }
  return share.status;
}

/**
 * Règle d'accès partenaire : consentement ACCEPTÉ, non révoqué, non expiré, pour CE partenaire,
 * (si fourni) CE tenant et CET exercice. Tout le reste est refusé.
 */
export function evaluateShareAccess(
  share: ShareLike | null | undefined,
  ctx: { partnerId: string; anneeId: string; now: Date; tenantId?: string },
): AccessDecision {
  if (!share) return { allowed: false, reason: "NON_ACCEPTE" };
  if (share.partnerId !== ctx.partnerId) return { allowed: false, reason: "PARTENAIRE_DIFFERENT" };
  if (ctx.tenantId !== undefined && share.tenantId !== ctx.tenantId) return { allowed: false, reason: "TENANT_DIFFERENT" };
  const status = resolveShareStatus(share, ctx.now);
  if (status === "REVOQUE") return { allowed: false, reason: "REVOQUE" };
  if (status === "EXPIRE") return { allowed: false, reason: "EXPIRE" };
  if (status !== "ACCEPTE") return { allowed: false, reason: "NON_ACCEPTE" };
  if (!share.anneeIds.includes(ctx.anneeId)) return { allowed: false, reason: "EXERCICE_NON_PARTAGE" };
  return { allowed: true, scopes: [...share.scopes] };
}

export const ACCESS_DENIAL_MESSAGES: Record<AccessDenial, string> = {
  PARTENAIRE_DIFFERENT: "Ce dossier n'est pas partagé avec votre institution.",
  TENANT_DIFFERENT: "Ce dossier n'est pas partagé avec votre institution.",
  NON_ACCEPTE: "Cette demande n'a pas été acceptée.",
  REVOQUE: "Le commerçant a révoqué le partage de ce dossier.",
  EXPIRE: "Le partage de ce dossier a expiré.",
  EXERCICE_NON_PARTAGE: "Cet exercice n'est pas inclus dans le partage.",
};

export function addMonths(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

export function normalizeScopes(input: unknown): ShareScope[] {
  const list = Array.isArray(input) ? input : [];
  const set = new Set<ShareScope>();
  for (const s of list) if ((SHARE_SCOPES as readonly string[]).includes(s as string)) set.add(s as ShareScope);
  // Le résumé est la base du dossier : toujours inclus.
  set.add("RESUME");
  return SHARE_SCOPES.filter((s) => set.has(s));
}

/** Export PDF : le document contient toutes les sections, il n'est donc offert que si tout est partagé. */
export function canExportPdf(scopes: ShareScope[]): boolean {
  return SHARE_SCOPES.every((s) => scopes.includes(s));
}

/**
 * Retire du dossier ce qui n'a pas été consenti. Les champs masqués sont remplacés par des
 * valeurs neutres (zéros, listes vides) ; `sections` indique à l'écran ce qui est visible.
 */
export function redactDossier(d: CreditDossier, scopes: ShareScope[]): CreditDossier {
  const has = (s: ShareScope) => scopes.includes(s);
  const out: CreditDossier = JSON.parse(JSON.stringify(d));
  if (!has("RESULTATS")) {
    out.results = {
      revenue: { ...out.results.revenue, monthly: [], average3: null, averageAll: null, retained: 0 },
      cmv: { ...out.results.cmv, amount: null, rate: null, coverage: null },
      table: { revenue: 0, cmv: null, grossMargin: null, charges: 0, netOperatingIncome: null },
    };
    out.charges = { monthlyTotal: 0, byCategory: [] };
  }
  if (!has("MENAGE")) {
    out.household = {
      ...out.household,
      lines: [], subtotal: 0, unforeseen: 0, total: 0, otherIncome: 0, ignoredOtherIncome: 0, monthlyWithdrawals: 0, withdrawalGap: null,
    };
  }
  if (!has("BILAN")) {
    out.balance = {
      cash: 0, receivables: 0, stock: 0, stockValuedAtSalePrice: out.balance.stockValuedAtSalePrice, fixedAssets: 0, currentAssets: 0,
      totalAssets: 0, shortTermDebts: 0, longTermDebts: 0, totalDebts: 0, equity: 0,
    };
  }
  if (!has("RATIOS")) out.ratios = [];
  if (!has("GARANTIES")) {
    out.guarantees = { items: [], total: 0, required: null, coverage: null };
    out.summary.guaranteesTotal = 0;
    out.summary.guaranteeCoverage = null;
  }
  if (!has("SIMULATEUR")) {
    out.simulation = null;
    out.requestedSimulation = null;
  }
  return out;
}
