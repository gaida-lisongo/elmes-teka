/*
 * Mise en forme du contexte du Conseiller (module pur, sans base de données ni import côté serveur).
 * Règles : un total par devise (jamais USD + CDF), pas de téléphone ni d'e-mail, clients par prénom + initiale.
 */
import { ALL_SECTIONS, type AdvisorRoleDef, type AdvisorSectionId } from "./roles";

export type Cur = "USD" | "CDF";
export type ByCur = Partial<Record<Cur, number>>;

export interface AdvisorSections {
  ventes?: {
    months: Array<{ month: string; USD?: { revenue: number; count: number }; CDF?: { revenue: number; count: number } }>;
    pending: Array<{ currency: string; amount: number; count: number }>;
  };
  boutiques?: Array<{ name: string; currency: string; revenue: number; count: number; averageBasket: number }>;
  vendeurs?: Array<{ name: string; currency: string; revenue: number; count: number }>;
  articles?: {
    top: Array<{ name: string; currency: string; revenue: number; qty: number }>;
    noSale: Array<{ name: string; qty: number }>;
  };
  stock?: {
    products: number;
    outOfStock: Array<{ name: string }>;
    belowThreshold: Array<{ name: string; qty: number; threshold: number }>;
    overstock: Array<{ name: string; qty: number }>;
  };
  clients?: {
    total: number;
    newLast30: number;
    segments: Array<{ currency: string; segment: string; count: number; revenue: number }>;
    atRisk: Array<{ name: string; currency: string; revenue: number; orders: number; daysSinceLast: number }>;
    top: Array<{ name: string; currency: string; revenue: number; orders: number; segment: string }>;
  };
  tresorerie?: {
    liquidity: ByCur;
    funds: ByCur;
    receivables: Array<{ currency: string; open: number; overdue: number; litigation: number }>;
    payables: Array<{ currency: string; open: number; overdue: number; disputed: number }>;
    fixedAssets: ByCur;
  };
  depenses?: {
    byCategory: Array<{ currency: string; category: string; amount: number; fixed: number }>;
    pendingCount: number;
  };
  promotions?: Array<{ name: string; code: string; reduction: number; usedOrders90: number; smsSent: number; credits: number }>;
  financement?: {
    currency: string;
    status: string;
    headline: string;
    recommendedAmount: number | null;
    limitingConstraint: string;
    retainedRevenue: number;
    capacity: number | null;
    installment: number | null;
    guaranteeCoverage: number | null;
    guaranteesTotal: number;
    ratios: Array<{ key: string; label: string; value: number | null; unit: string; verdict: string }>;
    signals: string[];
    missing: Array<{ field: string; impact: string }>;
    reason: string;
  } | null;
  partenariats?: Array<{ partner: string; status: string; amount: number | null; currency: string | null; date: string }>;
  /** Recommandations de promotions par segment RFM, calculées par le moteur déterministe (jamais par le modèle). */
  recoPromotions?: Array<{ currency: string; segment: string; title: string; detail: string; customers: number | null }>;
}

export interface AdvisorContext {
  /** Date de génération, heure de Kinshasa (JJ/MM/AAAA). */
  date: string;
  company: string;
  plan: string;
  sections: AdvisorSections;
  /** Sections qui n'ont pas pu être lues (le conseiller le dit au lieu d'inventer). */
  unavailable: AdvisorSectionId[];
}

const CHAR_BUDGET = 9000;

export function fmtMoney(amount: number, currency: string): string {
  const d = currency === "USD" ? 2 : 0;
  const [i, f] = Math.abs(amount).toFixed(d).split(".");
  return `${amount < 0 ? "-" : ""}${i.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}${f ? "," + f : ""} ${currency}`;
}

/** Retire tout ce qui ressemble à un e-mail ou un numéro de téléphone (défense en profondeur). */
export function scrubPII(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[e-mail masqué]")
    .replace(/(?:\+|\b00)\d[\d\s.-]{7,}\d/g, "[numéro masqué]")
    .replace(/\b0\d(?:[\s.-]?\d){7,8}\b/g, "[numéro masqué]")
    .replace(/\b\d{9,}\b/g, "[numéro masqué]");
}

/** « Jean-Pierre Mukendi » → « Jean-Pierre M. » ; jamais le nom complet, jamais un contact. */
export function clientLabel(name: unknown): string {
  const raw = typeof name === "string" ? scrubPII(name).replace(/\[[^\]]*\]/g, "").trim() : "";
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Client";
  const first = parts[0].slice(0, 20);
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

/** Libellé libre (article, boutique, vendeur) : sans retour à la ligne ni contact, longueur bornée. */
function label(value: unknown, max = 40): string {
  return scrubPII(String(value ?? "")).replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, max) || "—";
}

const list = <T,>(items: T[] | undefined, n: number): T[] => (items ?? []).slice(0, n);
const slug = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) || "x";
const pctText = (part: number, total: number) => (total > 0 ? `${Math.round((part / total) * 100)} %` : "0 %");

export interface ContextFact { id: string; text: string }
interface Block { title: string; facts: ContextFact[] }

/**
 * Règle d'or : le modèle ne calcule JAMAIS un chiffre. Chaque montant, pourcentage, rang et écart est calculé ici,
 * côté serveur, et porte un identifiant stable (ex. ventes_2026-12_usd) que le modèle cite.
 */
function sectionBlock(id: AdvisorSectionId, s: AdvisorSections, full: boolean): Block | null {
  const F = (fid: string, text: string): ContextFact => ({ id: fid, text });
  switch (id) {
    case "ventes": {
      const v = s.ventes;
      if (!v) return null;
      const facts: ContextFact[] = [];
      for (const m of v.months) for (const c of ["USD", "CDF"] as const) {
        if (m[c]) facts.push(F(`ventes_${m.month}_${c.toLowerCase()}`, `${m.month} en ${c} : ${fmtMoney(m[c]!.revenue, c)}, ${m[c]!.count} ventes`));
      }
      // Variation entre les deux derniers mois COMPLETS, calculée ici.
      const done = v.months.slice(0, -1);
      const [prev, last] = [done[done.length - 2], done[done.length - 1]];
      for (const c of ["USD", "CDF"] as const) {
        if (prev?.[c] && last?.[c] && prev[c]!.revenue > 0) {
          const d = ((last[c]!.revenue - prev[c]!.revenue) / prev[c]!.revenue) * 100;
          facts.push(F(`ventes_variation_${c.toLowerCase()}`, `Variation ${prev.month} → ${last.month} en ${c} : ${d >= 0 ? "+" : ""}${d.toFixed(0)} %`));
        }
      }
      for (const p of v.pending) facts.push(F(`ventes_attente_${p.currency.toLowerCase()}`, `Ventes en attente (pas encore une recette) en ${p.currency} : ${fmtMoney(p.amount, p.currency)}, ${p.count} ventes`));
      return { title: "VENTES (confirmées, payées ou livrées ; le mois en cours est partiel)", facts };
    }
    case "boutiques": {
      const rows = list(s.boutiques, full ? 12 : 4);
      if (!rows.length) return null;
      const totals: Record<string, number> = {};
      for (const b of s.boutiques ?? []) totals[b.currency] = (totals[b.currency] ?? 0) + b.revenue;
      const rank: Record<string, number> = {};
      return { title: "BOUTIQUES, 90 derniers jours (rang 1 = meilleure)", facts: rows.map((b) => {
        const n = (rank[b.currency] = (rank[b.currency] ?? 0) + 1);
        return F(`boutique_${n}_${b.currency.toLowerCase()}`, `${label(b.name)} : ${fmtMoney(b.revenue, b.currency)} (${pctText(b.revenue, totals[b.currency])} du CA ${b.currency}), ${b.count} ventes, panier moyen ${fmtMoney(b.averageBasket, b.currency)}`);
      }) };
    }
    case "vendeurs": {
      const rows = list(s.vendeurs, full ? 12 : 4);
      if (!rows.length) return null;
      const totals: Record<string, number> = {};
      for (const b of s.vendeurs ?? []) totals[b.currency] = (totals[b.currency] ?? 0) + b.revenue;
      const rank: Record<string, number> = {};
      return { title: "VENDEURS, 90 derniers jours (rang 1 = meilleur)", facts: rows.map((b) => {
        const n = (rank[b.currency] = (rank[b.currency] ?? 0) + 1);
        return F(`vendeur_${n}_${b.currency.toLowerCase()}`, `${label(b.name, 24)} : ${fmtMoney(b.revenue, b.currency)} (${pctText(b.revenue, totals[b.currency])} du CA ${b.currency}), ${b.count} ventes`);
      }) };
    }
    case "articles": {
      const a = s.articles;
      if (!a) return null;
      const rank: Record<string, number> = {};
      const facts = list(a.top, full ? 12 : 5).map((t) => {
        const n = (rank[t.currency] = (rank[t.currency] ?? 0) + 1);
        return F(`article_${n}_${t.currency.toLowerCase()}`, `${label(t.name)} : ${fmtMoney(t.revenue, t.currency)}, ${t.qty} vendus`);
      });
      if (full) list(a.noSale, 8).forEach((n, i) => facts.push(F(`article_sans_vente_${i + 1}`, `${label(n.name)} : ${n.qty} en stock, aucune vente depuis 90 jours`)));
      return { title: "ARTICLES, 90 derniers jours (rang 1 = meilleur)", facts };
    }
    case "stock": {
      const st = s.stock;
      if (!st) return null;
      const facts: ContextFact[] = [
        F("stock_ruptures", `Ruptures (${st.outOfStock.length} sur ${st.products} articles suivis) : ${list(st.outOfStock, 8).map((p) => label(p.name)).join(", ") || "aucune"}`),
      ];
      list(st.belowThreshold, 8).forEach((p, i) => facts.push(F(`stock_seuil_${i + 1}`, `${label(p.name)} : ${p.qty} en stock, seuil critique ${p.threshold}`)));
      if (full) list(st.overstock, 8).forEach((p, i) => facts.push(F(`stock_surstock_${i + 1}`, `${label(p.name)} : ${p.qty} en stock sans vente depuis 90 jours (stock dormant)`)));
      return { title: "STOCK", facts };
    }
    case "clients": {
      const c = s.clients;
      if (!c) return null;
      const facts: ContextFact[] = [
        F("clients_total", `${c.total} clients enregistrés`),
        F("clients_nouveaux_30j", `${c.newLast30} nouveaux clients sur 30 jours`),
      ];
      for (const x of list(c.segments, 12)) facts.push(F(`segment_${slug(x.segment)}_${x.currency.toLowerCase()}`, `Segment RFM « ${x.segment} » en ${x.currency} : ${x.count} clients, ${fmtMoney(x.revenue, x.currency)}`));
      if (full) {
        const rr: Record<string, number> = {};
        for (const x of list(c.atRisk, 8)) {
          const n = (rr[x.currency] = (rr[x.currency] ?? 0) + 1);
          facts.push(F(`client_risque_${n}_${x.currency.toLowerCase()}`, `${clientLabel(x.name)} (à relancer) : ${fmtMoney(x.revenue, x.currency)}, ${x.orders} achats, dernier il y a ${x.daysSinceLast} jours`));
        }
        const rt: Record<string, number> = {};
        for (const x of list(c.top, 8)) {
          const n = (rt[x.currency] = (rt[x.currency] ?? 0) + 1);
          facts.push(F(`client_top_${n}_${x.currency.toLowerCase()}`, `${clientLabel(x.name)} (${x.segment}) : ${fmtMoney(x.revenue, x.currency)}, ${x.orders} achats`));
        }
      }
      return { title: "CLIENTS (dates de naissance non enregistrées dans ELMES-TEKA)", facts };
    }
    case "tresorerie": {
      const t = s.tresorerie;
      if (!t) return null;
      const facts: ContextFact[] = [];
      for (const c of ["USD", "CDF"] as const) {
        if (t.liquidity[c] !== undefined) facts.push(F(`liquidites_${c.toLowerCase()}`, `Liquidités en ${c} : ${fmtMoney(t.liquidity[c]!, c)}`));
        if (t.funds[c] !== undefined) facts.push(F(`fonds_${c.toLowerCase()}`, `Fonds propres (apports − retraits) en ${c} : ${fmtMoney(t.funds[c]!, c)}`));
        if (t.fixedAssets[c] !== undefined) facts.push(F(`immobilisations_${c.toLowerCase()}`, `Immobilisations (valeur nette) en ${c} : ${fmtMoney(t.fixedAssets[c]!, c)}`));
      }
      for (const r of t.receivables) facts.push(F(`creances_${r.currency.toLowerCase()}`, `Créances en ${r.currency} : ${fmtMoney(r.open, r.currency)} à encaisser, dont ${fmtMoney(r.overdue, r.currency)} en retard${r.litigation ? `, et ${fmtMoney(r.litigation, r.currency)} en contentieux` : ""}`));
      for (const r of t.payables) facts.push(F(`dettes_${r.currency.toLowerCase()}`, `Dettes en ${r.currency} : ${fmtMoney(r.open, r.currency)} à payer, dont ${fmtMoney(r.overdue, r.currency)} en retard${r.disputed ? `, et ${fmtMoney(r.disputed, r.currency)} litigieux` : ""}`));
      return { title: "TRÉSORERIE ET BILAN (par devise)", facts };
    }
    case "depenses": {
      const d = s.depenses;
      if (!d) return null;
      const facts = list(d.byCategory, 14).map((r) => F(`charge_${slug(r.category)}_${r.currency.toLowerCase()}`, `${r.category} en ${r.currency}, 3 mois : ${fmtMoney(r.amount, r.currency)} (dont fixe ${fmtMoney(r.fixed, r.currency)})`));
      facts.push(F("depenses_en_attente", `${d.pendingCount} dépenses en attente d'approbation`));
      return { title: "CHARGES APPROUVÉES, 3 derniers mois", facts };
    }
    case "promotions": {
      const facts = list(s.promotions, 8).map((p, i) => F(`promo_${i + 1}`, `${label(p.name)} (code ${label(p.code, 12)}, −${p.reduction} %) : ${p.usedOrders90} ventes sur 90 jours, ${p.smsSent} SMS envoyés, ${p.credits} crédits SMS`));
      if (!facts.length) facts.push(F("promo_aucune", "Aucune promotion active"));
      return { title: "PROMOTIONS ACTIVES", facts };
    }
    case "financement": {
      const f = s.financement;
      if (!f) return { title: "DOSSIER DE FINANCEMENT", facts: [F("fin_indisponible", "Dossier indisponible (pack ou données insuffisantes)")] };
      const m = (v: number | null) => (v === null ? "non calculable" : fmtMoney(v, f.currency));
      const facts: ContextFact[] = [
        F("fin_statut", `Statut du dossier : ${f.status}. ${label(f.headline, 160)}`),
        F("fin_montant", `Montant raisonnable estimé : ${m(f.recommendedAmount)} ; contrainte limitante : ${f.limitingConstraint}`),
        F("fin_ca_retenu", `Recettes mensuelles retenues : ${m(f.retainedRevenue)}`),
        F("fin_capacite", `Capacité de remboursement mensuelle : ${m(f.capacity)} ; mensualité estimée : ${m(f.installment)}`),
        F("fin_garanties", `Garanties mobilisables : ${fmtMoney(f.guaranteesTotal, f.currency)} ; couverture : ${f.guaranteeCoverage === null ? "non calculable" : Math.round(f.guaranteeCoverage * 100) + " %"}`),
      ];
      for (const r of list(f.ratios, 8)) facts.push(F(`fin_ratio_${slug(r.key)}`, `${r.label} : ${r.value === null ? "non calculable" : r.unit === "jours" ? r.value.toFixed(0) + " jours" : Math.round(r.value * 100) + " %"} (${r.verdict})`));
      list(f.signals, 6).forEach((x, i) => facts.push(F(`fin_alerte_${i + 1}`, label(x, 160))));
      list(f.missing, 6).forEach((x, i) => facts.push(F(`fin_manquant_${i + 1}`, `Donnée manquante : ${label(x.field, 40)} — ${label(x.impact, 120)}`)));
      facts.push(F("fin_raison", `Raison de la recommandation du moteur : ${label(f.reason, 200)}`));
      return { title: `DOSSIER DE FINANCEMENT (moteur de crédit, en ${f.currency}, estimation non contractuelle)`, facts };
    }
    case "recoPromotions": {
      const r = s.recoPromotions;
      if (!r || !r.length) return null;
      return { title: "PROMOTIONS RECOMMANDÉES PAR LE MOTEUR RFM (déterministe : explique et priorise, ne les remplace pas)", facts: list(r, 8).map((x, i) => F(`reco_promo_${i + 1}`, `${label(x.segment, 30)} en ${x.currency} : ${label(x.title, 80)}${x.customers !== null ? `, ${x.customers} clients concernés` : ""}. ${label(x.detail, 200)}`)) };
    }
    case "partenariats": {
      const p = s.partenariats;
      if (!p || !p.length) return { title: "DEMANDES DE PARTENARIAT", facts: [F("partenariat_aucun", "Aucune demande de partenariat enregistrée (ou module non disponible)")] };
      return { title: "DEMANDES DE PARTENARIAT", facts: list(p, 8).map((x, i) => F(`partenariat_${i + 1}`, `${label(x.partner)} : ${x.status}${x.amount !== null && x.currency ? `, ${fmtMoney(x.amount, x.currency)}` : ""}, le ${x.date}`)) };
    }
  }
}

export interface FormattedContext {
  text: string;
  /** Identifiants de chiffres présents dans `text` : seuls ceux-là peuvent être cités. */
  ids: string[];
  /** Texte de chaque chiffre, pour l'afficher à côté d'une recommandation qui le cite. */
  texts: Record<string, string>;
}

/** Contexte en texte compact, un chiffre par ligne avec son identifiant. Les sections du rôle sont détaillées, les autres résumées. */
export function buildFormattedContext(ctx: AdvisorContext, role?: Pick<AdvisorRoleDef, "sections">): FormattedContext {
  const focus = new Set<AdvisorSectionId>(role?.sections ?? ALL_SECTIONS);
  const lines: string[] = [`Date : ${ctx.date} (heure de Kinshasa). Entreprise : ${label(ctx.company, 60)}. Pack : ${ctx.plan}.`,
    "Chaque ligne commence par [identifiant] : cite ces identifiants, jamais d'autres chiffres."];
  const ids: string[] = [];
  const texts: Record<string, string> = {};
  for (const id of ALL_SECTIONS) {
    if (!focus.has(id) && id === "financement") continue;
    const block = sectionBlock(id, ctx.sections, focus.has(id));
    if (!block || !block.facts.length) continue;
    lines.push("", block.title + " :");
    for (const f of block.facts) { lines.push(`  [${f.id}] ${f.text}`); ids.push(f.id); texts[f.id] = f.text; }
  }
  if (ctx.unavailable.length) lines.push("", `SECTIONS NON LUES : ${ctx.unavailable.join(", ")}. Dis-le si la question en dépend.`);
  let text = lines.join("\n");
  if (text.length > CHAR_BUDGET) text = text.slice(0, CHAR_BUDGET) + "\n[contexte tronqué]";
  const kept = ids.filter((id) => text.includes(`[${id}]`));
  return { text, ids: kept, texts: Object.fromEntries(kept.map((id) => [id, texts[id]])) };
}

/** Texte seul (compatibilité et tests). */
export function formatAdvisorContext(ctx: AdvisorContext, role?: Pick<AdvisorRoleDef, "sections">): string {
  return buildFormattedContext(ctx, role).text;
}
