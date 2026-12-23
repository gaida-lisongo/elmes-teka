/*
 * Chargeur serveur des états financiers. `tenantId` vient TOUJOURS de la session (jamais du client).
 * Filtrage par DATE (et non par exercice) : une période peut traverser deux exercices.
 */
import { Types } from "mongoose";

import Annee from "@/lib/models/Annee";
import Commande from "@/lib/models/Commande";
import Creance from "@/lib/models/Creance";
import Depense from "@/lib/models/Depense";
import Dette from "@/lib/models/Dette";
import Fonds from "@/lib/models/Fonds";
import Immobilisation from "@/lib/models/Immobilisation";
import Liquidite from "@/lib/models/Liquidite";
import Product from "@/lib/models/Product";
import Stock from "@/lib/models/Stock";
import Store from "@/lib/models/Store";
import { pendingExpenseMatch, pendingOrderMatch, chargeExpenseMatch, revenueOrderMatch, VALID_CASH_STATUS } from "@/lib/business/rules";
import { currencyMatch, type Currency } from "@/lib/utils/money";
import { computeSituation, computeStatements, costKey, PURCHASE_CATEGORY, type CostMap } from "./compute";
import type { StatementPeriod } from "./period";

export async function loadStatements(
  tenantId: string,
  period: StatementPeriod,
  scope: { currencies: Currency[]; preference: Currency | "ALL" },
) {
  if (!Types.ObjectId.isValid(tenantId)) throw new Error("Tenant invalide.");
  const tid = new Types.ObjectId(tenantId);
  const base = { tenantId: tid, ...currencyMatch(scope.preference) };
  const between = { $gte: period.start, $lte: period.end };

  const stores = await Store.find({ tenantId: tid }).select("_id").lean();
  const latestAnnee = await Annee.findOne({ tenantId: tid, debut: { $lte: new Date() } }).sort({ debut: -1 }).select("_id").lean();

  const [orders, expenses, cash, funds, receivables, debts, assets, stockRows, purchases] = await Promise.all([
    Commande.find({ ...base, createdAt: between, status: { $in: [...revenueOrderMatch().status.$in, ...pendingOrderMatch().status.$in] } })
      .select("createdAt currency totalAmount reference status commandes.product commandes.qte commandes.total").lean(),
    Depense.find({ ...base, createdAt: between, status: { $in: [...chargeExpenseMatch().status.$in, ...pendingExpenseMatch().status.$in] } })
      .select("createdAt currency totalAmount reference status depenses.category depenses.libelle depenses.amount").lean(),
    Liquidite.find({ ...base, status: VALID_CASH_STATUS, dateOperation: between }).select("dateOperation currency montant type status").lean(),
    Fonds.find({ ...base, status: VALID_CASH_STATUS, dateOperation: between }).select("dateOperation currency montant type status").lean(),
    Creance.find({ ...base, dateCreation: { $lte: period.end } }).select("currency montant status dateCreation").lean(),
    Dette.find({ ...base, dateCreation: { $lte: period.end } }).select("currency montant status dateCreation").lean(),
    Immobilisation.find({ tenantId: tid }).select("currency valeurAchat dureeVieAns dateAcquisition status").lean(),
    latestAnnee && stores.length
      ? Stock.aggregate<{ _id: Types.ObjectId; qte: number }>([
          { $match: { shopId: { $in: stores.map((s) => s._id) }, anneeId: latestAnnee._id, status: "ACTIVE" } },
          { $unwind: "$stocks" },
          { $group: { _id: "$stocks.product", qte: { $sum: "$stocks.qte" } } },
        ])
      : Promise.resolve([] as Array<{ _id: Types.ObjectId; qte: number }>),
    /* Dernier achat approuvé par article et par devise, jusqu'à la fin de la période. */
    Depense.aggregate<{ _id: { product: Types.ObjectId; currency: string }; amount: number; qte: number }>([
      { $match: { tenantId: tid, ...chargeExpenseMatch(), createdAt: { $lte: period.end } } },
      { $sort: { createdAt: -1 } },
      { $unwind: "$depenses" },
      { $match: { "depenses.category": PURCHASE_CATEGORY, "depenses.product": { $exists: true, $ne: null }, "depenses.qte": { $gt: 0 } } },
      { $group: { _id: { product: "$depenses.product", currency: "$currency" }, amount: { $first: "$depenses.amount" }, qte: { $first: "$depenses.qte" } } },
    ]),
  ]);

  /* Coût unitaire : dernier achat, remplacé par le coût saisi sur la fiche article s'il existe (même devise). */
  const costs: CostMap = new Map();
  for (const p of purchases) {
    if (p.qte > 0 && p.amount > 0) costs.set(costKey(String(p._id.product), p._id.currency), p.amount / p.qte);
  }
  const productIds = new Set<string>(stockRows.map((r) => String(r._id)));
  for (const o of orders) for (const line of o.commandes) productIds.add(String(line.product));
  const products = productIds.size
    ? await Product.find({ tenantId: tid, _id: { $in: [...productIds] } }).select("purchasePrice").lean()
    : [];
  for (const p of products) {
    for (const price of p.purchasePrice ?? []) if (price.amount > 0) costs.set(costKey(String(p._id), price.currency), price.amount);
  }

  const statements = computeStatements({
    start: period.start,
    end: period.end,
    currencies: scope.currencies,
    costs,
    sales: orders.map((o) => ({
      date: o.createdAt, currency: o.currency, amount: o.totalAmount, reference: o.reference, status: o.status,
      lines: o.commandes.map((l) => ({ productId: String(l.product), qte: l.qte, total: l.total })),
    })),
    expenses: expenses.map((e) => ({
      date: e.createdAt, currency: e.currency, amount: e.totalAmount, reference: e.reference, status: e.status,
      lines: e.depenses.map((l) => ({ category: l.category, label: l.libelle, amount: l.amount })),
    })),
    moves: [...cash, ...funds].map((m) => ({ date: m.dateOperation, currency: m.currency, amount: m.montant, status: m.status, kind: m.type })),
  });

  const situation = computeSituation({
    end: period.end,
    currencies: scope.currencies,
    costs,
    receivables: receivables.map((r) => ({ currency: r.currency, amount: r.montant, status: r.status, date: r.dateCreation })),
    debts: debts.map((r) => ({ currency: r.currency, amount: r.montant, status: r.status, date: r.dateCreation })),
    // Anciens biens sans devise : lus comme CDF (règle du modèle).
    assets: assets.map((a) => ({ currency: a.currency ?? "CDF", value: a.valeurAchat, lifeYears: a.dureeVieAns, acquired: a.dateAcquisition, status: a.status })),
    stock: stockRows.map((r) => ({ productId: String(r._id), qte: r.qte })),
  });

  return { statements, situation };
}
