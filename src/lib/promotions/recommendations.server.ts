/*
 * Recommandations de promotions pour un tenant — côté serveur (Mongoose).
 * Rassemble les données (RFM, stock dormant, marge connue) puis délègue au moteur pur `recommend.ts`.
 * LECTURE SEULE : aucune écriture, aucun envoi.
 *
 * Réutilisable par le Conseiller IA : `getPromotionRecommendations(tenantId, currency)`.
 */
import { Types } from "mongoose";
import connectToDb from "@/lib/utils/db";
import Commande from "@/lib/models/Commande";
import Product from "@/lib/models/Product";
import Stock from "@/lib/models/Stock";
import Store from "@/lib/models/Store";
import Annee from "@/lib/models/Annee";
import { BUSINESS_UTC_OFFSET_MINUTES, netLineRevenueExpr, netRatioStage, revenueOrderMatch } from "@/lib/business/rules";
import { computeRFM, RFM_DEFAULT_WINDOW_DAYS } from "@/lib/mining/customer-rfm";
import type { Currency } from "@/lib/utils/money";
import { recommendPromotions, type DormantStockItem, type RecommendResult } from "@/lib/promotions/recommend";

/** Un article est « dormant » s'il est en stock et sans vente depuis au moins ce nombre de jours. */
export const DORMANT_STOCK_DAYS = 60;
/** La marge n'est « connue » que si les articles à prix d'achat renseigné font au moins cette part du chiffre d'affaires. */
export const MIN_MARGIN_COVERAGE = 0.5;

type PriceList = Array<{ amount: number; currency: string }> | undefined;
const priceIn = (list: PriceList, currency: string): number | null => {
  const found = (list ?? []).find((p) => p.currency === currency);
  return found && found.amount > 0 ? found.amount : null;
};

export async function getPromotionRecommendations(tenantId: string, currency: Currency, now: Date = new Date()): Promise<RecommendResult> {
  await connectToDb();
  const tid = new Types.ObjectId(tenantId);

  const offset = BUSINESS_UTC_OFFSET_MINUTES * 60_000;
  const localDay = Math.floor((now.getTime() + offset) / 86_400_000) * 86_400_000;
  const since = new Date(localDay - RFM_DEFAULT_WINDOW_DAYS * 86_400_000 - offset);

  const [rfm, soldByProduct, stores, annee] = await Promise.all([
    computeRFM(tenantId, null, currency, now),
    Commande.aggregate<{ _id: Types.ObjectId; revenue: number; qty: number; lastSale: Date; buyers: Types.ObjectId[] }>([
      { $match: { tenantId: tid, currency, createdAt: { $gte: since }, ...revenueOrderMatch() } },
      netRatioStage(),
      { $unwind: "$commandes" },
      { $match: { "commandes.currency": currency } },
      {
        $group: {
          _id: "$commandes.product",
          revenue: { $sum: netLineRevenueExpr() },
          qty: { $sum: "$commandes.qte" },
          lastSale: { $max: "$createdAt" },
          buyers: { $addToSet: "$clientId" },
        },
      },
    ]),
    Store.find({ tenantId: tid }).select("_id").lean(),
    Annee.findOne({ tenantId: tid }).sort({ debut: -1 }).select("_id status").lean(),
  ]);

  // Exercice courant : l'exercice ACTIVE s'il existe, sinon le plus récent.
  let anneeId = annee?._id;
  const active = await Annee.findOne({ tenantId: tid, status: "ACTIVE" }).sort({ debut: -1 }).select("_id").lean();
  if (active) anneeId = active._id;

  const storeIds = stores.map((s) => s._id);
  const stockRows = anneeId && storeIds.length
    ? await Stock.aggregate<{ _id: Types.ObjectId; qte: number }>([
        { $match: { shopId: { $in: storeIds }, anneeId, status: "ACTIVE" } },
        { $unwind: "$stocks" },
        { $group: { _id: "$stocks.product", qte: { $sum: "$stocks.qte" } } },
      ])
    : [];

  const productIds = [...new Set([...soldByProduct.map((r) => String(r._id)), ...stockRows.map((r) => String(r._id))])].map((id) => new Types.ObjectId(id));
  const products = productIds.length
    ? await Product.find({ tenantId: tid, _id: { $in: productIds } }).select("designation categorie price purchasePrice status").lean()
    : [];
  const productById = new Map(products.map((p) => [String(p._id), p]));
  const soldById = new Map(soldByProduct.map((r) => [String(r._id), r]));

  /* Marge brute connue : seulement sur les articles dont le prix d'achat est renseigné dans cette devise. */
  let revenueAll = 0;
  let revenueCosted = 0;
  let costTotal = 0;
  for (const r of soldByProduct) {
    revenueAll += r.revenue;
    const cost = priceIn(productById.get(String(r._id))?.purchasePrice, currency);
    if (cost != null) {
      revenueCosted += r.revenue;
      costTotal += cost * r.qty;
    }
  }
  const coverage = revenueAll > 0 ? revenueCosted / revenueAll : 0;
  const marginPct = coverage >= MIN_MARGIN_COVERAGE && revenueCosted > 0 ? Math.round(((revenueCosted - costTotal) / revenueCosted) * 1000) / 10 : null;

  /* Stock dormant : en stock, sans vente depuis DORMANT_STOCK_DAYS jours (ou jamais vendu). */
  const dormantStock: DormantStockItem[] = [];
  for (const row of stockRows) {
    if (!(row.qte > 0)) continue;
    const id = String(row._id);
    const p = productById.get(id);
    if (!p || p.status !== "ACTIVE") continue;
    const sold = soldById.get(id);
    const daysSince = sold ? Math.max(0, Math.floor((now.getTime() - new Date(sold.lastSale).getTime()) / 86_400_000)) : null;
    if (daysSince != null && daysSince < DORMANT_STOCK_DAYS) continue;
    dormantStock.push({
      productId: id,
      designation: p.designation,
      categorie: p.categorie,
      quantity: row.qte,
      daysSinceLastSale: daysSince,
      unitPrice: priceIn(p.price, currency),
      unitCost: priceIn(p.purchasePrice, currency),
      buyerClientIds: (sold?.buyers ?? []).map(String),
    });
  }

  return recommendPromotions({ currency, now, rfm, dormantStock, marginPct });
}

/** Une analyse par devise de la liste, jamais additionnées. */
export async function getPromotionRecommendationsFor(tenantId: string, currencies: Currency[]): Promise<RecommendResult[]> {
  return Promise.all(currencies.map((c) => getPromotionRecommendations(tenantId, c)));
}
