/*
 * Moteur de recommandation de promotions — PUR et DÉTERMINISTE (aucun Mongoose, aucune IA).
 *
 * Entrée : les entrées RFM du tenant (une seule devise), quelques agrégats (stock dormant, marge
 * connue) et la date de référence. Sortie : 3 à 6 recommandations priorisées, chacune avec le
 * segment ciblé, le type de promotion, des paramètres bornés, la raison chiffrée, l'impact estimé
 * (prudent) et, quand la marge est connue, le seuil de rentabilité.
 *
 * Règles fixes (voir RULES) :
 * - Le modèle `Promotion` ne sait exprimer qu'une remise en % (0 à 100) accordée aux clients
 *   associés, avec un seuil de ventes minimum et une devise. Tous les types ci-dessous se
 *   ramènent à ces deux paramètres ; durée, article et palier de panier sont des repères écrits
 *   dans la description, pas des contraintes appliquées à la caisse.
 * - Aucune remise ne dépasse la marge connue : plafond = MARGIN_SHARE_MAX × marge.
 * - Aucune recommandation sans au moins MIN_ACTIVE_CLIENTS clients actifs.
 * - Jamais de somme entre devises : une exécution = une devise.
 * - Les téléphones n'apparaissent jamais dans la sortie : nom et identifiant seulement.
 */
import { roundMoney } from "@/lib/business/rules";
import { businessDaysSince, type RFMEntry } from "@/lib/mining/rfm-score";

/* ── Types ─────────────────────────────────────────────────────────── */

export type PromotionKind = "FIDELITE" | "RECONQUETE" | "SECONDE_COMMANDE" | "RELANCE" | "PALIER_VOLUME" | "LIQUIDATION";

export const KIND_LABELS: Record<PromotionKind, string> = {
  FIDELITE: "Récompense de fidélité",
  RECONQUETE: "Offre de reconquête",
  SECONDE_COMMANDE: "Incitation à la 2e commande",
  RELANCE: "Relance sans remise",
  PALIER_VOLUME: "Remise sur volume",
  LIQUIDATION: "Déstockage ciblé",
};

export interface DormantStockItem {
  productId: string;
  designation: string;
  categorie?: string;
  /** Quantité en stock (> 0). */
  quantity: number;
  /** Jours depuis la dernière vente de l'article ; null = jamais vendu. */
  daysSinceLastSale: number | null;
  /** Prix de vente unitaire dans la devise de l'analyse ; null si inconnu. */
  unitPrice: number | null;
  /** Prix d'achat unitaire dans la même devise ; null si inconnu. */
  unitCost: number | null;
  /** Identifiants des clients qui ont déjà acheté cet article. */
  buyerClientIds: string[];
}

export interface RecommendInput {
  currency: "USD" | "CDF";
  /** Date de référence (heure de Kinshasa pour les jours écoulés). */
  now: Date;
  rfm: RFMEntry[];
  dormantStock?: DormantStockItem[];
  /** Marge brute globale connue, en % du chiffre d'affaires (0–100) ; null = inconnue. */
  marginPct?: number | null;
}

export interface AudienceClient {
  id: string;
  name: string;
}

export interface PromotionRecommendation {
  /** Clé stable (ex. « RECONQUETE », « LIQUIDATION:ab12 »). */
  id: string;
  priority: number;
  kind: PromotionKind;
  kindLabel: string;
  segmentLabel: string;
  /** Segments RFM d'origine des clients ciblés. */
  rfmSegments: string[];
  audience: { count: number; clients: AudienceClient[] };
  params: {
    reductionPct: number;
    /** Nombre minimum de VENTES du client (documents de recette) : tous les clients ciblés le remplissent. */
    minSales: number;
    durationDays: number;
    productId?: string;
    productName?: string;
    category?: string;
    /** Palier de panier indicatif, dans la devise de la promotion. */
    basketThreshold?: number;
  };
  /** Valeurs proposées au formulaire de création (le tenant relit et valide). */
  draft: { designation: string; code: string; description: string; reduction: number; commandes: number; currency: "USD" | "CDF" };
  reason: string;
  impact: { returnRatePct: number; expectedClients: number; estimatedRevenue: number; currency: "USD" | "CDF"; sentence: string };
  breakEven: { sentence: string; upliftPct?: number; clients?: number } | null;
  warnings: string[];
}

export interface SegmentSummary {
  name: string;
  count: number;
  /** Part des clients actifs sur la période, en %, arrondie à l'unité. */
  sharePct: number;
  revenue: number;
  /** Panier moyen = chiffre d'affaires ÷ ventes du segment. */
  avgBasket: number;
}

export interface RecommendResult {
  currency: "USD" | "CDF";
  status: "ok" | "insufficient";
  notice: string | null;
  totalClients: number;
  activeClients: number;
  marginKnown: boolean;
  segments: SegmentSummary[];
  recommendations: PromotionRecommendation[];
}

/* ── Règles ────────────────────────────────────────────────────────── */

export const MIN_ACTIVE_CLIENTS = 10;
export const ACTIVE_WINDOW_DAYS = 90;
export const MIN_GROUP_SIZE = 3;
export const MAX_RECOMMENDATIONS = 6;
/** Une remise ne dépasse jamais cette part de la marge connue (le reste est le bénéfice conservé). */
export const MARGIN_SHARE_MAX = 0.5;
/** Un crédit SMS = 2 USD pour 30 crédits (voir initiatePromotionRecharge). */
export const SMS_COST_USD = 2 / 30;

const DORMANT_MIN_DAYS = 30;
const NEW_CLIENT_MAX_DAYS = 45;
const LOYAL_MAX_DAYS = 60;
const SLEEPING_MIN_DAYS = 45;
const BIG_BASKET_RATIO = 1.25;

interface Rule {
  /** Remise par défaut (%) sans marge connue ; bornée ensuite par la marge. */
  defaultPct: number;
  durationDays: number;
  /** Part prudente des clients ciblés qui répondent. */
  returnRate: number;
  code: string;
}

const RULES: Record<PromotionKind, Rule> = {
  FIDELITE: { defaultPct: 5, durationDays: 30, returnRate: 0.25, code: "FIDELE" },
  RECONQUETE: { defaultPct: 10, durationDays: 14, returnRate: 0.2, code: "RETOUR" },
  SECONDE_COMMANDE: { defaultPct: 5, durationDays: 21, returnRate: 0.25, code: "BIENVENUE" },
  RELANCE: { defaultPct: 0, durationDays: 7, returnRate: 0.1, code: "RELANCE" },
  PALIER_VOLUME: { defaultPct: 8, durationDays: 30, returnRate: 0.2, code: "GROSPANIER" },
  LIQUIDATION: { defaultPct: 10, durationDays: 14, returnRate: 0.25, code: "DESTOCK" },
};

/** Ordre fixe de départage à impact égal. */
const KIND_RANK: Record<PromotionKind, number> = { RECONQUETE: 0, LIQUIDATION: 1, SECONDE_COMMANDE: 2, PALIER_VOLUME: 3, FIDELITE: 4, RELANCE: 5 };

/* ── Utilitaires ───────────────────────────────────────────────────── */

/** Montant lisible : milliers séparés par une espace insécable, virgule décimale, devise après. */
export function formatMoney(amount: number, currency: string): string {
  const value = roundMoney(amount, currency);
  const fixed = Math.abs(value).toFixed(currency === "USD" ? 2 : 0);
  const [int, dec] = fixed.split(".");
  const grouped = int!.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  const text = dec && Number(dec) !== 0 ? `${grouped},${dec}` : grouped;
  return `${value < 0 ? "−" : ""}${text}\u00A0${currency}`;
}

const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);
const num = (n: number) => String(Math.round(n));

function cmpClients(a: RFMEntry, b: RFMEntry): number {
  return b.totalRevenue - a.totalRevenue || (a.clientId < b.clientId ? -1 : a.clientId > b.clientId ? 1 : 0);
}

/** Remise finale : règle par défaut, bornée par la marge connue. */
export function boundedDiscount(defaultPct: number, marginPct: number | null | undefined): number {
  if (defaultPct <= 0) return 0;
  if (marginPct == null || !Number.isFinite(marginPct)) return defaultPct;
  if (marginPct <= 0) return 0;
  return Math.max(0, Math.min(defaultPct, Math.floor(marginPct * MARGIN_SHARE_MAX)));
}

function summarize(group: RFMEntry[]) {
  const revenue = group.reduce((s, c) => s + c.totalRevenue, 0);
  const orders = group.reduce((s, c) => s + c.orderCount, 0);
  return {
    revenue,
    orders,
    avgRevenue: group.length ? revenue / group.length : 0,
    avgOrders: group.length ? orders / group.length : 0,
    avgBasket: orders > 0 ? revenue / orders : 0,
    minOrders: group.length ? Math.min(...group.map((c) => c.orderCount)) : 1,
  };
}

/* ── Moteur ────────────────────────────────────────────────────────── */

export function recommendPromotions(input: RecommendInput): RecommendResult {
  const { currency, now } = input;
  const rfm = [...input.rfm].sort(cmpClients);
  const marginPct = input.marginPct != null && Number.isFinite(input.marginPct) ? input.marginPct : null;
  const daysOf = new Map(rfm.map((c) => [c.clientId, businessDaysSince(new Date(c.lastOrderDate), now)]));
  const activeClients = rfm.filter((c) => (daysOf.get(c.clientId) ?? 0) <= ACTIVE_WINDOW_DAYS).length;

  // Répartition par segment (toujours fournie, même sans recommandation).
  const segMap = new Map<string, RFMEntry[]>();
  for (const c of rfm) segMap.set(c.segment, [...(segMap.get(c.segment) ?? []), c]);
  const segments: SegmentSummary[] = [...segMap.entries()]
    .map(([name, list]) => {
      const s = summarize(list);
      return {
        name,
        count: list.length,
        sharePct: rfm.length ? Math.round((list.length / rfm.length) * 100) : 0,
        revenue: roundMoney(s.revenue, currency),
        avgBasket: roundMoney(s.avgBasket, currency),
      };
    })
    .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1));

  const base = { currency, totalClients: rfm.length, activeClients, marginKnown: marginPct != null, segments };

  if (activeClients < MIN_ACTIVE_CLIENTS) {
    return {
      ...base,
      status: "insufficient",
      notice: `Données insuffisantes : ${activeClients} ${plural(activeClients, "client actif", "clients actifs")} sur les ${ACTIVE_WINDOW_DAYS} derniers jours en ${currency} (minimum ${MIN_ACTIVE_CLIENTS}). Les recommandations apparaîtront avec plus de ventes.`,
      recommendations: [],
    };
  }

  const all = summarize(rfm);
  const tenantBasket = all.avgBasket;

  /* Chaque client entre dans UN seul groupe, par ordre de priorité. */
  const groups: Record<"LOYAL" | "NEW" | "WINBACK" | "VOLUME" | "SLEEPING", RFMEntry[]> = { LOYAL: [], NEW: [], WINBACK: [], VOLUME: [], SLEEPING: [] };
  for (const c of rfm) {
    const d = daysOf.get(c.clientId) ?? 0;
    const basket = c.orderCount > 0 ? c.totalRevenue / c.orderCount : 0;
    if ((c.segment === "Champions" || c.segment === "Loyaux") && d <= LOYAL_MAX_DAYS) groups.LOYAL.push(c);
    else if (c.orderCount === 1 && d <= NEW_CLIENT_MAX_DAYS) groups.NEW.push(c);
    else if (c.scoreR === 1 && c.scoreM >= 2 && d >= DORMANT_MIN_DAYS) groups.WINBACK.push(c);
    else if (c.scoreF === 1 && c.scoreM >= 2 && tenantBasket > 0 && basket >= tenantBasket * BIG_BASKET_RATIO) groups.VOLUME.push(c);
    else if (c.scoreM === 1 && d >= SLEEPING_MIN_DAYS) groups.SLEEPING.push(c);
  }

  const out: Array<Omit<PromotionRecommendation, "priority">> = [];

  const build = (
    kind: PromotionKind,
    key: string,
    segmentLabel: string,
    members: RFMEntry[],
    opts: {
      reductionPct: number;
      reason: string;
      basisBasket: number;
      extra?: Partial<PromotionRecommendation["params"]>;
      descriptionLead: string;
      warnings?: string[];
      /** Bénéfice par client revenu, base du seuil de rentabilité (marge propre à l'article le cas échéant). */
      marginForBreakEven?: number | null;
      cannibalizes: boolean;
      expectedClientsOverride?: number;
      revenueOverride?: number;
    },
  ) => {
    const rule = RULES[kind];
    const sum = summarize(members);
    const d = opts.reductionPct;
    const expectedClients = opts.expectedClientsOverride ?? Math.max(1, Math.round(members.length * rule.returnRate));
    const estimated = opts.revenueOverride ?? roundMoney(expectedClients * opts.basisBasket * (1 - d / 100), currency);
    const ratePct = Math.round(rule.returnRate * 100);
    const params: PromotionRecommendation["params"] = { reductionPct: d, minSales: sum.minOrders, durationDays: rule.durationDays, ...opts.extra };

    const warnings = [...(opts.warnings ?? [])];
    const m = opts.marginForBreakEven ?? marginPct;
    let breakEven: PromotionRecommendation["breakEven"] = null;
    if (m == null) {
      warnings.push("Marge inconnue : renseignez le prix d'achat des articles pour borner la remise et calculer le seuil de rentabilité.");
    } else if (d > 0 && m > d) {
      if (opts.cannibalizes) {
        const uplift = Math.ceil((d / (m - d)) * 100);
        breakEven = {
          upliftPct: uplift,
          sentence: `Seuil de rentabilité : la remise de ${d} % (marge de ${num(m)} %) est couverte si les ventes à ces clients augmentent d'au moins ${uplift} %.`,
        };
      } else if (currency === "USD" && opts.basisBasket > 0) {
        const profitPerReturn = (opts.basisBasket * (m - d)) / 100;
        const smsCost = members.length * SMS_COST_USD;
        const clients = Math.max(1, Math.ceil(smsCost / profitPerReturn));
        breakEven = {
          clients,
          sentence: `Seuil de rentabilité : ${clients} ${plural(clients, "client revenu", "clients revenus")} sur ${members.length} suffit${clients > 1 ? "ent" : ""} à couvrir les SMS (environ ${formatMoney(smsCost, "USD")}) et la remise de ${d} %.`,
        };
      }
    } else if (d > 0 && m <= d) {
      warnings.push("La remise atteint la marge connue : aucune marge ne reste sur ces ventes.");
    }

    const code = `${rule.code}${d > 0 ? d : ""}`;
    const descParts = [opts.descriptionLead, d > 0 ? `Remise de ${d} % sur la vente.` : "Aucune remise : message de relance uniquement."];
    descParts.push(`Offre à proposer pendant ${rule.durationDays} jours, puis à désactiver.`);
    if (params.basketThreshold) descParts.push(`Palier indicatif : paniers à partir de ${formatMoney(params.basketThreshold, currency)}.`);
    if (params.productName) descParts.push(`Article concerné : ${params.productName}.`);

    out.push({
      id: key,
      kind,
      kindLabel: KIND_LABELS[kind],
      segmentLabel,
      rfmSegments: [...new Set(members.map((c) => c.segment))].sort(),
      audience: { count: members.length, clients: members.map((c) => ({ id: c.clientId, name: c.name })) },
      params,
      draft: {
        designation: `${KIND_LABELS[kind]} — ${segmentLabel}`.slice(0, 120),
        code,
        description: descParts.join(" "),
        reduction: d,
        commandes: sum.minOrders,
        currency,
      },
      reason: opts.reason,
      impact: {
        returnRatePct: ratePct,
        expectedClients,
        estimatedRevenue: estimated,
        currency,
        sentence: `Si ${ratePct} % reviennent (${expectedClients} ${plural(expectedClients, "client", "clients")}) : environ ${formatMoney(estimated, currency)} de ventes.`,
      },
      breakEven,
      warnings,
    });
  };

  const discount = (kind: PromotionKind) => boundedDiscount(RULES[kind].defaultPct, marginPct);
  const nClients = (n: number) => `${n} ${plural(n, "client", "clients")}`;

  // 1. Clients à risque qui dépensaient beaucoup → reconquête.
  if (groups.WINBACK.length >= MIN_GROUP_SIZE) {
    const g = groups.WINBACK;
    const s = summarize(g);
    const minDays = Math.min(...g.map((c) => daysOf.get(c.clientId) ?? 0));
    build("RECONQUETE", "RECONQUETE", "Clients à risque, gros acheteurs", g, {
      reductionPct: discount("RECONQUETE"),
      basisBasket: s.avgBasket,
      cannibalizes: false,
      reason: `${nClients(g.length)} n'${g.length > 1 ? "ont" : "a"} rien acheté depuis au moins ${minDays} jours alors qu'ils avaient dépensé en moyenne ${formatMoney(s.avgRevenue, currency)} chacun.`,
      descriptionLead: "Offre de retour réservée aux clients qui n'ont pas acheté depuis un moment.",
    });
  }

  // 2. Nouveaux clients → 2e commande.
  if (groups.NEW.length >= MIN_GROUP_SIZE) {
    const g = groups.NEW;
    const s = summarize(g);
    build("SECONDE_COMMANDE", "SECONDE_COMMANDE", "Nouveaux clients", g, {
      reductionPct: discount("SECONDE_COMMANDE"),
      basisBasket: s.avgBasket,
      cannibalizes: false,
      reason: `${nClients(g.length)} ${g.length > 1 ? "ont" : "a"} fait une première commande depuis moins de ${NEW_CLIENT_MAX_DAYS} jours (panier moyen ${formatMoney(s.avgBasket, currency)}) et n'ont pas encore racheté.`,
      descriptionLead: "Incitation à passer une deuxième commande.",
    });
  }

  // 3. Gros paniers peu fréquents → remise sur volume.
  if (groups.VOLUME.length >= MIN_GROUP_SIZE) {
    const g = groups.VOLUME;
    const s = summarize(g);
    const maxOrders = Math.max(...g.map((c) => c.orderCount));
    const ratio = tenantBasket > 0 ? Math.round((s.avgBasket / tenantBasket) * 10) / 10 : 0;
    const threshold = roundMoney(Math.max(tenantBasket * 1.5, s.avgBasket * 0.9), currency);
    build("PALIER_VOLUME", "PALIER_VOLUME", "Gros paniers peu fréquents", g, {
      reductionPct: discount("PALIER_VOLUME"),
      basisBasket: s.avgBasket,
      cannibalizes: true,
      extra: { basketThreshold: threshold },
      reason: `${nClients(g.length)} commande${g.length > 1 ? "nt" : ""} rarement (${maxOrders} ${plural(maxOrders, "vente", "ventes")} au plus) mais avec un panier moyen de ${formatMoney(s.avgBasket, currency)}, soit ${String(ratio).replace(".", ",")} fois la moyenne de ${formatMoney(tenantBasket, currency)}.`,
      descriptionLead: "Remise pour encourager les gros paniers et rapprocher les commandes.",
    });
  }

  // 4. Fidèles → récompense sans remise forte.
  if (groups.LOYAL.length >= MIN_GROUP_SIZE) {
    const g = groups.LOYAL;
    const s = summarize(g);
    const share = all.revenue > 0 ? Math.round((s.revenue / all.revenue) * 100) : 0;
    build("FIDELITE", "FIDELITE", "Clients fidèles et champions", g, {
      reductionPct: discount("FIDELITE"),
      basisBasket: s.avgBasket,
      cannibalizes: true,
      reason: `${nClients(g.length)} fidèle${g.length > 1 ? "s" : ""} (${num(s.avgOrders)} ${plural(Math.round(s.avgOrders), "vente", "ventes")} en moyenne, panier de ${formatMoney(s.avgBasket, currency)}) ${g.length > 1 ? "assurent" : "assure"} ${share} % du chiffre d'affaires : une petite récompense et un accès en avant-première suffisent.`,
      descriptionLead: "Récompense de fidélité et accès en avant-première aux nouveautés, sans remise forte.",
    });
  }

  // 5. Endormis à petit panier → relance sans remise.
  if (groups.SLEEPING.length >= MIN_GROUP_SIZE) {
    const g = groups.SLEEPING;
    const s = summarize(g);
    const minDays = Math.min(...g.map((c) => daysOf.get(c.clientId) ?? 0));
    build("RELANCE", "RELANCE", "Clients endormis à petit panier", g, {
      reductionPct: 0,
      basisBasket: s.avgBasket,
      cannibalizes: false,
      reason: `${nClients(g.length)} à petit panier (${formatMoney(s.avgBasket, currency)} en moyenne) n'${g.length > 1 ? "ont" : "a"} pas acheté depuis au moins ${minDays} jours : un simple SMS de relance, sans remise, coûte peu.`,
      descriptionLead: "Message de relance à faible coût.",
    });
  }

  // 6. Stock dormant → déstockage auprès des acheteurs habituels (2 articles de plus grande valeur au plus).
  const rfmById = new Map(rfm.map((c) => [c.clientId, c]));
  const dormant = (input.dormantStock ?? [])
    .filter((p) => p.quantity > 0 && p.unitPrice != null && p.unitPrice > 0)
    .map((p) => ({ p, buyers: [...new Set(p.buyerClientIds)].map((id) => rfmById.get(id)).filter((c): c is RFMEntry => !!c).sort(cmpClients), value: p.quantity * (p.unitPrice as number) }))
    .filter((x) => x.buyers.length >= MIN_GROUP_SIZE)
    .sort((a, b) => b.value - a.value || (a.p.productId < b.p.productId ? -1 : 1))
    .slice(0, 2);
  for (const { p, buyers, value } of dormant) {
    const price = p.unitPrice as number;
    const productMargin = p.unitCost != null && p.unitCost >= 0 ? ((price - p.unitCost) / price) * 100 : null;
    // La remise s'applique à toute la vente : on borne par la marge la plus basse connue.
    const knownMargins = [productMargin, marginPct].filter((v): v is number => v != null);
    const binding = knownMargins.length ? Math.min(...knownMargins) : null;
    const d = boundedDiscount(RULES.LIQUIDATION.defaultPct, binding);
    const rate = RULES.LIQUIDATION.returnRate;
    const units = Math.min(p.quantity, Math.max(1, Math.round(buyers.length * rate)));
    const revenue = roundMoney(units * price * (1 - d / 100), currency);
    const since = p.daysSinceLastSale == null ? "n'a jamais été vendu" : `n'a pas été vendu depuis ${p.daysSinceLastSale} jours`;
    build("LIQUIDATION", `LIQUIDATION:${p.productId}`, `Acheteurs de « ${p.designation} »`, buyers, {
      reductionPct: d,
      basisBasket: price,
      cannibalizes: false,
      marginForBreakEven: binding,
      expectedClientsOverride: units,
      revenueOverride: revenue,
      extra: { productId: p.productId, productName: p.designation, ...(p.categorie ? { category: p.categorie } : {}) },
      reason: `${num(p.quantity)} ${plural(p.quantity, "unité", "unités")} de « ${p.designation} » (${formatMoney(value, currency)} en stock) dorment : l'article ${since}, et ${nClients(buyers.length)} l'${buyers.length > 1 ? "ont" : "a"} déjà acheté.`,
      descriptionLead: `Déstockage de « ${p.designation} » auprès des clients qui l'achètent déjà.`,
      warnings: ["La remise s'applique à toute la vente du client, pas seulement à cet article : gardez l'offre courte."],
    });
  }

  const ranked = out
    .sort((a, b) => b.impact.estimatedRevenue - a.impact.estimatedRevenue || KIND_RANK[a.kind] - KIND_RANK[b.kind] || (a.id < b.id ? -1 : 1))
    .slice(0, MAX_RECOMMENDATIONS)
    .map((r, i) => ({ ...r, priority: i + 1 }));

  return {
    ...base,
    status: "ok",
    notice: ranked.length ? null : "Aucun groupe de clients assez net pour recommander une promotion pour l'instant.",
    recommendations: ranked,
  };
}
