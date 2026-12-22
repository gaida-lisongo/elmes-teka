import { Types, type PipelineStage } from "mongoose";
import connectToDb from "@/lib/utils/db";
import Commande from "@/lib/models/Commande";
import Customer from "@/lib/models/Customer";
import Promotion from "@/lib/models/Promotion";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { isCurrency, type Currency } from "@/lib/utils/money";
import { BUSINESS_TIMEZONE, REVENUE_ORDER_STATUSES } from "@/lib/business/rules";

/*
 * Agrégations des pages Clients et promotions (espace Tenant).
 * Le tenantId vient TOUJOURS de la session ; montants groupés par devise, jamais additionnés entre devises.
 */

const TZ = BUSINESS_TIMEZONE;
const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

/** Les 12 derniers mois (clé AAAA-MM, libellé « Jan 26 »), le mois en cours en dernier. */
function lastTwelveMonths() {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit" });
  const now = fmt.format(new Date()).slice(0, 7);
  let y = Number(now.slice(0, 4));
  let m = Number(now.slice(5, 7));
  const keys: string[] = [];
  for (let i = 0; i < 12; i++) {
    keys.unshift(`${y}-${String(m).padStart(2, "0")}`);
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
  }
  const labels = keys.map((k) => `${MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}`);
  // Borne basse : premier jour du plus ancien mois (marge d'un jour pour le fuseau, filtrée ensuite par clé).
  const since = new Date(Date.UTC(Number(keys[0].slice(0, 4)), Number(keys[0].slice(5, 7)) - 1, 1) - 86_400_000);
  return { keys, labels, since };
}

export interface ClientsInsights {
  months: string[];
  /** Clients enregistrés par mois (12 derniers mois). */
  newCustomers: number[];
  newThisMonth: number;
  activePromotions: number;
  /** Crédits SMS restants, toutes promotions non archivées (un crédit = un SMS, pas un montant). */
  smsCredits: number;
  smsSent: number;
}

export async function getClientsInsights(): Promise<ClientsInsights> {
  const { tenantId } = await requireTenantSession();
  await connectToDb();
  const tid = new Types.ObjectId(tenantId);
  const { keys, labels, since } = lastTwelveMonths();

  const [byMonth, promos] = await Promise.all([
    Customer.aggregate<{ _id: string; count: number }>([
      { $match: { tenantId: tid, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: TZ } }, count: { $sum: 1 } } },
    ]),
    Promotion.aggregate<{ _id: null; active: number; credits: number; sent: number }>([
      { $match: { tenantId: tid, status: { $ne: "ARCHIVED" } } },
      {
        $group: {
          _id: null,
          active: { $sum: { $cond: [{ $eq: ["$status", "ACTIVE"] }, 1, 0] } },
          credits: { $sum: { $ifNull: ["$credits", 0] } },
          sent: { $sum: { $ifNull: ["$smsStats.sent", 0] } },
        },
      },
    ]),
  ]);

  const newCustomers = keys.map((k) => byMonth.find((g) => g._id === k)?.count ?? 0);
  return {
    months: labels,
    newCustomers,
    newThisMonth: newCustomers[newCustomers.length - 1] ?? 0,
    activePromotions: promos[0]?.active ?? 0,
    smsCredits: promos[0]?.credits ?? 0,
    smsSent: promos[0]?.sent ?? 0,
  };
}

export interface PromotionInsights {
  months: string[];
  /** Ventes ayant bénéficié de la promotion, par mois et par devise (12 derniers mois). */
  revenue: Array<{ currency: Currency; data: number[] }>;
  orders: number[];
}

/** Utilisation mensuelle d'une promotion du tenant connecté. `null` si la promotion n'est pas à lui. */
export async function getPromotionInsights(promotionId: string): Promise<PromotionInsights | null> {
  const { tenantId } = await requireTenantSession();
  if (!Types.ObjectId.isValid(promotionId)) return null;
  await connectToDb();
  const tid = new Types.ObjectId(tenantId);
  const pid = new Types.ObjectId(promotionId);
  const owned = await Promotion.exists({ _id: pid, tenantId: tid });
  if (!owned) return null;
  const { match: currencyFilter } = await getCurrencyScope();
  const { keys, labels, since } = lastTwelveMonths();

  const grouped = await Commande.aggregate<{ _id: { month: string; currency: string }; orders: number; revenue: number }>([
    { $match: { tenantId: tid, "promotion.promotionId": pid, status: { $in: REVENUE_ORDER_STATUSES }, createdAt: { $gte: since }, ...currencyFilter } },
    {
      $group: {
        _id: { month: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: TZ } }, currency: "$currency" },
        orders: { $sum: 1 },
        revenue: { $sum: "$totalAmount" },
      },
    },
  ]);

  const series = new Map<Currency, number[]>();
  const orders = keys.map(() => 0);
  for (const g of grouped) {
    const i = keys.indexOf(g._id.month);
    if (i < 0 || !isCurrency(g._id.currency)) continue;
    const data = series.get(g._id.currency) ?? keys.map(() => 0);
    data[i] += g.revenue;
    series.set(g._id.currency, data);
    orders[i] += g.orders;
  }
  return {
    months: labels,
    revenue: (["USD", "CDF"] as Currency[]).filter((c) => series.has(c)).map((c) => ({ currency: c, data: series.get(c)! })),
    orders,
  };
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const VALID_ORDER_STATUSES = REVENUE_ORDER_STATUSES; // src/lib/business/rules.ts
const RANKING_PAGE_SIZE = 12;

export interface RankedCustomer {
  rank: number;
  id: string;
  name: string;
  phone: string;
  email: string;
  matricule: string;
  revenue: number;
  orders: number;
  products: number;
  lastOrder: string | null;
  promotions: number;
  createdAt: string;
}

export interface CustomerRanking {
  /** Devise du classement : une seule à la fois, jamais de somme USD + CDF. */
  currency: Currency;
  /** Devises proposées en onglets (préférence « Toutes ») ; une seule sinon. */
  currencies: Currency[];
  items: RankedCustomer[];
  /** Meilleur chiffre d'affaires de la devise, pour les barres relatives. */
  topRevenue: number;
  /** Meilleur client de la devise (tous clients, hors recherche) ; null s'il n'y a aucune vente. */
  best: { name: string; revenue: number; orders: number } | null;
  total: number;
  page: number;
  totalPages: number;
  search: string;
}

/**
 * Classement de TOUS les clients du tenant, du meilleur au moins bon, par chiffre d'affaires
 * des ventes valides (confirmées, payées, livrées) dans UNE devise. Les clients sans achat
 * dans cette devise ferment la marche (0), triés par date d'enregistrement.
 */
export async function getCustomerRanking(input: { currency?: string; page?: number; search?: string }): Promise<CustomerRanking> {
  const { tenantId } = await requireTenantSession();
  await connectToDb();
  const tid = new Types.ObjectId(tenantId);
  const { currencies } = await getCurrencyScope();
  // La devise demandée n'est retenue que si elle fait partie du périmètre validé côté serveur.
  const currency: Currency = isCurrency(input.currency) && currencies.includes(input.currency) ? input.currency : currencies[0];
  const page = Math.max(1, Math.floor(input.page ?? 1));
  const search = (input.search ?? "").trim().slice(0, 100);

  // La recherche s'applique après le classement : le rang affiché reste le rang réel du client.
  const searchStages: PipelineStage.FacetPipelineStage[] = [];
  if (search) {
    const regex = { $regex: escapeRegex(search), $options: "i" };
    searchStages.push({ $match: { $or: [{ name: regex }, { phone: regex }, { matricule: regex }] } });
  }

  const rankingStages: PipelineStage.FacetPipelineStage[] = [
    { $match: { tenantId: tid } },
    {
      $lookup: {
        from: "commandes",
        let: { cid: "$_id" },
        pipeline: [
          { $match: { $expr: { $eq: ["$clientId", "$$cid"] }, tenantId: tid, currency, status: { $in: VALID_ORDER_STATUSES } } },
          { $group: { _id: null, revenue: { $sum: "$totalAmount" }, orders: { $sum: 1 }, products: { $sum: { $size: "$commandes" } }, lastOrder: { $max: "$createdAt" } } },
        ],
        as: "sales",
      },
    },
    { $unwind: { path: "$sales", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        name: 1, phone: 1, email: 1, matricule: 1, promotions: 1, createdAt: 1,
        revenue: { $ifNull: ["$sales.revenue", 0] },
        orders: { $ifNull: ["$sales.orders", 0] },
        products: { $ifNull: ["$sales.products", 0] },
        lastOrder: { $ifNull: ["$sales.lastOrder", null] },
      },
    },
    { $sort: { revenue: -1, orders: -1, createdAt: -1, _id: 1 } },
  ];

  const [result] = await Customer.aggregate<{
    items: Array<{ _id: Types.ObjectId; name: string; phone: string; email?: string; matricule: string; promotions?: Types.ObjectId[]; createdAt: Date; revenue: number; orders: number; products: number; lastOrder: Date | null }>;
    meta: Array<{ total: number }>;
    top: Array<{ revenue: number; name: string; orders: number }>;
  }>([...rankingStages, ...searchStages, { $facet: {
    items: [{ $skip: (page - 1) * RANKING_PAGE_SIZE }, { $limit: RANKING_PAGE_SIZE }],
    meta: [{ $count: "total" }],
    top: [{ $limit: 1 }, { $project: { revenue: 1, name: 1, orders: 1 } }],
  } }]);

  // Avec une recherche, le rang reste celui du classement complet (identifiants seuls, dans le même ordre).
  const positions = search
    ? new Map(
        (await Customer.aggregate<{ _id: Types.ObjectId }>([...rankingStages, { $project: { _id: 1 } }])).map((c, i) => [c._id.toString(), i + 1]),
      )
    : null;
  const total = result?.meta?.[0]?.total ?? 0;
  // Avec une recherche, le premier résultat n'est pas forcément le meilleur client : on le recalcule sans filtre.
  let bestRow: { revenue: number; name: string; orders: number } | null = result?.top?.[0] ?? null;
  if (search) {
    const [row] = await Commande.aggregate<{ _id: Types.ObjectId; revenue: number; orders: number }>([
      { $match: { tenantId: tid, currency, status: { $in: VALID_ORDER_STATUSES } } },
      { $group: { _id: "$clientId", revenue: { $sum: "$totalAmount" }, orders: { $sum: 1 } } },
      { $sort: { revenue: -1 } },
      { $limit: 1 },
    ]);
    const c = row ? await Customer.findOne({ _id: row._id, tenantId: tid }).select("name").lean() : null;
    bestRow = row && c ? { revenue: row.revenue, orders: row.orders, name: c.name } : null;
  }
  return {
    currency,
    currencies,
    items: (result?.items ?? []).map((c, i) => ({
      rank: positions?.get(c._id.toString()) ?? (page - 1) * RANKING_PAGE_SIZE + i + 1,
      id: c._id.toString(),
      name: c.name,
      phone: c.phone ?? "",
      email: c.email ?? "",
      matricule: c.matricule ?? "",
      revenue: c.revenue,
      orders: c.orders,
      products: c.products,
      lastOrder: c.lastOrder ? new Date(c.lastOrder).toISOString() : null,
      promotions: c.promotions?.length ?? 0,
      createdAt: new Date(c.createdAt).toISOString(),
    })),
    topRevenue: result?.top?.[0]?.revenue ?? 0,
    best: bestRow && bestRow.revenue > 0 ? { name: bestRow.name, revenue: bestRow.revenue, orders: bestRow.orders } : null,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / RANKING_PAGE_SIZE)),
    search,
  };
}
