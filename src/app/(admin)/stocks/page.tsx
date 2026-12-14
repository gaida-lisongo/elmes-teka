import { redirect } from "next/navigation";
import { Types } from "mongoose";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import { getPreferredCurrency } from "@/lib/utils/currency-server";
import { isCurrency, matchesPreference, type Currency } from "@/lib/utils/money";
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
  /** Devise du prix unitaire ; null si aucun prix dans la devise choisie. */
  currency: Currency | null;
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

  // Le prix d'un article est une liste { montant, devise }. En USD ou CDF, on prend le prix dans
  // cette devise (sinon « sans prix ») ; en « Toutes », le premier prix existant. Jamais de conversion.
  const unitPrice = (
    prices?: Array<{ amount: number; currency: string }>,
  ): { amount: number; currency: Currency } | null => {
    const found = prices?.find((price) => matchesPreference(price.currency, preferred));
    return found && isCurrency(found.currency) ? { amount: found.amount, currency: found.currency } : null;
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
        currency: prod.price?.currency ?? null,
        prixUnitaire: prod.price?.amount ?? null,
        valeurTotale: prod.price === null ? null : item.qte * prod.price.amount,
        seuilCritique: prod.seuilCritique,
      });
    }
  }

  rows.sort((a, b) =>
    a.storeDesignation.localeCompare(b.storeDesignation) ||
    a.productDesignation.localeCompare(b.productDesignation)
  );

  const anneeLabel = `${new Date(anneeActive.debut).getFullYear()} - ${new Date(anneeActive.fin).getFullYear()}`;

  return (
    <StocksOverviewClient
      anneeLabel={anneeLabel}
      rows={rows}
    />
  );
}
