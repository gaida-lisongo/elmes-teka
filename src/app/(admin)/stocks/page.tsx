import { redirect } from "next/navigation";
import { Types } from "mongoose";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import { getExchangeRate } from "@/lib/utils/exchange-rate";
import { getPreferredCurrency } from "@/lib/utils/currency-server";
import { convertMoney, isCurrency, type Currency } from "@/lib/utils/money";
import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";
import Stock from "@/lib/models/Stock";
import Product from "@/lib/models/Product";
import Store from "@/lib/models/Store";
import StocksOverviewClient from "./StocksOverviewClient";

interface StockRow {
  storeId: string;
  storeDesignation: string;
  productId: string;
  productDesignation: string;
  qte: number;
  /** Prix unitaire dans la devise d'affichage ; null si aucun prix convertible. */
  prixUnitaire: number | null;
  valeurTotale: number | null;
  seuilCritique: number;
}

export default async function StocksOverviewPage() {
  let tenantId: string;
  try {
    const session = await requireTenantSession();
    tenantId = session.tenantId;
  } catch {
    redirect("/");
  }

  await connectToDb();

  const preferred = await getPreferredCurrency();
  const tenantOid = new Types.ObjectId(tenantId!);

  // Exercice actif du tenant
  const anneeActive = await Annee.findOne({
    tenantId: tenantOid,
    status: "ACTIVE",
  })
    .select("_id debut fin slug")
    .sort({ debut: -1 })
    .lean();

  if (!anneeActive) {
    return (
      <StocksOverviewClient
        anneeLabel={null}
        rows={[]}
        totalValeur={0}
        currency={preferred}
      />
    );
  }

  // Boutiques du tenant
  const stores = await Store.find({ tenantId: tenantOid, status: { $in: ["ACTIVE", "PENDING_PAYMENT"] } })
    .select("_id designation")
    .lean();

  const storeMap = new Map(stores.map((s) => [s._id.toString(), s.designation]));

  // Stocks actifs pour cet exercice
  const stocks = await Stock.find({
    anneeId: anneeActive._id,
    shopId: { $in: stores.map((s) => s._id) },
    status: "ACTIVE",
  })
    .select("shopId stocks")
    .lean();

  // Récupère tous les productIds référencés
  const productIds = [
    ...new Set(
      stocks.flatMap((s) => s.stocks.map((item) => item.product.toString()))
    ),
  ];

  const products = await Product.find({ _id: { $in: productIds } })
    .select("_id designation price seuilCritique")
    .lean();

  // Le prix d'un article est une liste { montant, devise } : on valorise dans la devise
  // d'affichage (prix dans cette devise s'il existe, sinon prix converti au taux de l'exercice).
  const exchange = await getExchangeRate(tenantId!, anneeActive._id.toString());
  const unitPrice = (prices?: Array<{ amount: number; currency: string }>): number | null => {
    const own = prices?.find((price) => price.currency === preferred);
    if (own) return own.amount;
    const other = prices?.find((price) => isCurrency(price.currency));
    if (!other) return null;
    const converted = convertMoney(other.amount, other.currency as Currency, preferred, exchange);
    return converted === null ? null : Math.round(converted * 100) / 100;
  };

  const productMap = new Map(
    products.map((p) => [
      p._id.toString(),
      { designation: p.designation, price: unitPrice(p.price), seuilCritique: p.seuilCritique ?? 0 },
    ])
  );

  const rows: StockRow[] = [];

  for (const stock of stocks) {
    const storeDesignation = storeMap.get(stock.shopId.toString()) ?? "Point de vente inconnu";
    for (const item of stock.stocks) {
      const pid = item.product.toString();
      const prod = productMap.get(pid);
      if (!prod) continue;
      rows.push({
        storeId: stock.shopId.toString(),
        storeDesignation,
        productId: pid,
        productDesignation: prod.designation,
        qte: item.qte,
        prixUnitaire: prod.price,
        valeurTotale: prod.price === null ? null : item.qte * prod.price,
        seuilCritique: prod.seuilCritique,
      });
    }
  }

  rows.sort((a, b) =>
    a.storeDesignation.localeCompare(b.storeDesignation) ||
    a.productDesignation.localeCompare(b.productDesignation)
  );

  const totalValeur = rows.reduce((sum, r) => sum + (r.valeurTotale ?? 0), 0);

  const anneeLabel = `${new Date(anneeActive.debut).getFullYear()} - ${new Date(anneeActive.fin).getFullYear()}`;

  return (
    <StocksOverviewClient
      anneeLabel={anneeLabel}
      rows={rows}
      totalValeur={totalValeur}
      currency={preferred}
    />
  );
}
