import { Types } from "mongoose";
import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";
import Product from "@/lib/models/Product";
import Stock from "@/lib/models/Stock";
import Store from "@/lib/models/Store";
import SupplyRequest from "@/lib/models/SupplyRequest";
import type {
  ExerciseInfo,
  StockLine,
  SupplyCounts,
  SupplyRequestItem,
  SupplyStatus,
  TenantExerciseStock,
} from "@/lib/stocks/types";

/*
 * Agrégations des écrans Catalogue et Stock. Le tenantId, le storeId et le salerId
 * viennent toujours de la session (requireTenantSession / requireSalerSession) :
 * ces fonctions ne doivent jamais recevoir un identifiant fourni par le client.
 */

const oid = (v: string) => new Types.ObjectId(v);
const yearLabel = (debut: Date, fin: Date) => `${debut.getFullYear()} - ${fin.getFullYear()}`;
const STORE_STATUSES: Array<"ACTIVE" | "PENDING_PAYMENT"> = ["ACTIVE", "PENDING_PAYMENT"];

function toExercise(a: { _id: Types.ObjectId; slug: string; debut: Date; fin: Date; status: string }): ExerciseInfo {
  return {
    id: a._id.toString(),
    slug: a.slug,
    label: yearLabel(new Date(a.debut), new Date(a.fin)),
    debut: new Date(a.debut).toISOString(),
    fin: new Date(a.fin).toISOString(),
    status: a.status,
  };
}

/** Lignes de stock actives d'un exercice pour les boutiques données, articles du tenant uniquement. */
async function loadLines(tenantId: string, anneeId: string, stores: Array<{ _id: Types.ObjectId; designation: string }>): Promise<StockLine[]> {
  if (stores.length === 0) return [];
  const storeName = new Map(stores.map((s) => [s._id.toString(), s.designation]));
  const stocks = await Stock.find({ anneeId: oid(anneeId), shopId: { $in: stores.map((s) => s._id) }, status: "ACTIVE" })
    .select("shopId stocks")
    .lean();
  const ids = [...new Set(stocks.flatMap((s) => s.stocks.map((i) => i.product.toString())))];
  const products = ids.length
    ? await Product.find({ _id: { $in: ids.map(oid) }, tenantId: oid(tenantId) })
        .select("_id designation code categorie price photos seuilCritique")
        .lean()
    : [];
  const byId = new Map(products.map((p) => [p._id.toString(), p]));
  const lines: StockLine[] = [];
  for (const stock of stocks) {
    const storeId = stock.shopId.toString();
    for (const item of stock.stocks) {
      const p = byId.get(item.product.toString());
      if (!p) continue;
      lines.push({
        storeId,
        storeDesignation: storeName.get(storeId) ?? "Point de vente",
        productId: p._id.toString(),
        designation: p.designation,
        code: p.code,
        categorie: p.categorie,
        photo: p.photos?.[0]?.url ?? null,
        qte: item.qte,
        seuilCritique: p.seuilCritique ?? 0,
        prices: (p.price ?? []).map((pr) => ({ amount: pr.amount, currency: pr.currency })),
      });
    }
  }
  return lines.sort((a, b) => a.storeDesignation.localeCompare(b.storeDesignation) || a.designation.localeCompare(b.designation));
}

async function countRequests(match: Record<string, unknown>): Promise<SupplyCounts> {
  const rows: Array<{ _id: SupplyStatus; n: number }> = await SupplyRequest.aggregate([
    { $match: match },
    { $group: { _id: "$status", n: { $sum: 1 } } },
  ]);
  const counts: SupplyCounts = { PENDING: 0, APPROVED: 0, REJECTED: 0, CANCELLED: 0 };
  rows.forEach((r) => {
    if (r._id in counts) counts[r._id] = r.n;
  });
  return counts;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function toRequest(r: any, storeName: Map<string, string>): SupplyRequestItem {
  const storeId = r.shopId?.toString() ?? "";
  return {
    id: r._id.toString(),
    reference: r.reference,
    storeId,
    storeDesignation: storeName.get(storeId) ?? "Point de vente",
    status: r.status,
    description: r.description ?? "",
    createdAt: new Date(r.createdAt).toISOString(),
    reviewedAt: r.reviewedAt ? new Date(r.reviewedAt).toISOString() : null,
    products: (r.products ?? []).map((p: any) => ({
      id: p.product?._id?.toString() ?? "",
      designation: p.product?.designation ?? "Article supprimé",
      code: p.product?.code ?? "",
      qte: p.qte,
    })),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Exercices du tenant, le plus récent d'abord. */
export async function listTenantExercises(tenantId: string): Promise<ExerciseInfo[]> {
  await connectToDb();
  const annees = await Annee.find({ tenantId: oid(tenantId) }).select("_id slug debut fin status").sort({ debut: -1 }).lean();
  return annees.map(toExercise);
}

/**
 * Stock d'un exercice pour le patron : toutes ses boutiques, compteurs des demandes
 * d'approvisionnement et les 30 dernières demandes. `slug` absent = exercice actif.
 */
export async function getTenantExerciseStock(tenantId: string, slug?: string): Promise<TenantExerciseStock | null> {
  await connectToDb();
  const tenantOid = oid(tenantId);
  const annee = slug
    ? await Annee.findOne({ tenantId: tenantOid, slug }).select("_id slug debut fin status").lean()
    : await Annee.findOne({ tenantId: tenantOid, status: "ACTIVE" }).select("_id slug debut fin status").sort({ debut: -1 }).lean();
  if (!annee) return null;

  const stores = await Store.find({ tenantId: tenantOid, status: { $in: STORE_STATUSES } }).select("_id designation").sort({ designation: 1 }).lean();
  const storeName = new Map(stores.map((s) => [s._id.toString(), s.designation]));
  const match = { tenantId: tenantOid, anneeId: annee._id };

  const [lines, counts, requests] = await Promise.all([
    loadLines(tenantId, annee._id.toString(), stores),
    countRequests(match),
    SupplyRequest.find(match).populate("products.product", "designation code").sort({ createdAt: -1 }).limit(30).lean(),
  ]);

  return {
    annee: toExercise(annee),
    stores: stores.map((s) => ({ id: s._id.toString(), designation: s.designation })),
    lines,
    counts,
    requests: requests.map((r) => toRequest(r, storeName)),
  };
}

/**
 * Stock de la boutique du vendeur pour un exercice actif, et compteurs de SES demandes
 * (même périmètre que listSupplyRequests). Le contexte vient de requireSubscribedSalerSession.
 */
export async function getSalerExerciseStock(
  context: { tenantId: string; storeId: string; storeDesignation: string; salerId: string },
  anneeId: string,
): Promise<{ lines: StockLine[]; counts: SupplyCounts }> {
  await connectToDb();
  const [lines, counts] = await Promise.all([
    loadLines(context.tenantId, anneeId, [{ _id: oid(context.storeId), designation: context.storeDesignation }]),
    countRequests({ tenantId: oid(context.tenantId), shopId: oid(context.storeId), anneeId: oid(anneeId), agentId: oid(context.salerId) }),
  ]);
  return { lines, counts };
}

/** Répartition du catalogue du tenant : par statut et par catégorie (10 premières). */
export async function getCatalogOverview(tenantId: string): Promise<{
  byStatus: { ACTIVE: number; INACTIVE: number; ARCHIVED: number };
  categories: Array<{ label: string; count: number }>;
}> {
  await connectToDb();
  const tenantOid = oid(tenantId);
  const [statusRows, categoryRows] = await Promise.all([
    Product.aggregate<{ _id: string; n: number }>([{ $match: { tenantId: tenantOid } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    Product.aggregate<{ _id: string; n: number }>([
      { $match: { tenantId: tenantOid, status: { $ne: "ARCHIVED" } } },
      { $group: { _id: "$categorie", n: { $sum: 1 } } },
      { $sort: { n: -1, _id: 1 } },
      { $limit: 10 },
    ]),
  ]);
  const byStatus = { ACTIVE: 0, INACTIVE: 0, ARCHIVED: 0 };
  statusRows.forEach((r) => {
    if (r._id in byStatus) byStatus[r._id as keyof typeof byStatus] = r.n;
  });
  return { byStatus, categories: categoryRows.map((r) => ({ label: r._id || "Sans catégorie", count: r.n })) };
}
