import { currentExercise } from "@/lib/business/exercice";
import { Types } from "mongoose";

import { getSession } from "@/lib/auth/session";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { requireSalerSession } from "@/lib/auth/require-saler";
import { requireTenantSession } from "@/lib/auth/require-tenant";
import Annee from "@/lib/models/Annee";
import Commande from "@/lib/models/Commande";
import Depense from "@/lib/models/Depense";
import Store from "@/lib/models/Store";
import SupplyRequest from "@/lib/models/SupplyRequest";
import {
  BUSINESS_TIMEZONE,
  CHARGE_EXPENSE_STATUSES,
  REVENUE_ORDER_STATUSES,
  businessDayBounds,
  netLineRevenueExpr,
  netRatioStage,
  roundMoney,
} from "@/lib/business/rules";
import type {
  DashboardData,
  ExerciseBalance,
  StoreMetric,
  DashboardAlert,
  TopClientItem,
} from "./types";

// Règles uniques : src/lib/business/rules.ts (recette CONFIRMED/PAID/DELIVERED, charge APPROVED).
const VALID_ORDER_STATUSES = REVENUE_ORDER_STATUSES;
const VALID_EXPENSE_STATUSES = CHARGE_EXPENSE_STATUSES;
const oid = (value: string) => new Types.ObjectId(value);
const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function resolveScope() {
  const session = await getSession();
  if (!session) throw new Error("SESSION_REQUIRED");
  if (session.accountType === "TENANT") {
    const context = await requireTenantSession();
    return { accountType: "TENANT" as const, tenantId: context.tenantId };
  }
  const context = await requireSalerSession();
  return {
    accountType: "SALER" as const,
    tenantId: context.tenantId,
    storeId: context.storeId,
  };
}

export async function getDashboardData(input: {
  chartAnnee?: string;
  targetAnnee?: string;
  rankingAnnee?: string;
  productsPage?: number;
  productSearch?: string;
}): Promise<DashboardData> {
  const scope = await resolveScope();
  // Devise de travail (cookie validé côté serveur) : jamais de conversion.
  const { preference, match: currencyMatch } = await getCurrencyScope();
  const tenantBase = {
    tenantId: oid(scope.tenantId),
    ...(scope.accountType === "SALER" ? { shopId: oid(scope.storeId) } : {}),
  };
  // Les requêtes financières ne remontent que la devise choisie (ou les deux, séparées).
  const base = { ...tenantBase, ...currencyMatch };

  // « Aujourd'hui » = journée de Kinshasa (UTC+1), pas la journée UTC.
  const { start: todayStart, end: todayEnd } = businessDayBounds();
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const exercisesRaw = await Annee.find({
    tenantId: scope.tenantId,
    status: { $in: ["ACTIVE", "COMPLETED"] },
  })
    .select("_id slug debut fin status")
    .sort({ debut: -1 })
    .lean();
  const exercises = exercisesRaw.map((year) => ({
    id: year._id.toString(),
    slug: year.slug,
    label: `${year.debut.getFullYear()} - ${year.fin.getFullYear()}`,
    startDate: year.debut.toISOString(),
    endDate: year.fin.toISOString(),
    status: year.status,
  }));
  const active =
    currentExercise(exercises);
  const validExercise = (value?: string) =>
    exercises.find((year) => year.id === value || year.slug === value)?.id ??
    null;
  const chartAnnee = validExercise(input.chartAnnee) ?? active?.id ?? null;
  const targetAnnee = validExercise(input.targetAnnee) ?? active?.id ?? null;
  const rankingAnnee =
    input.rankingAnnee === "all" ? null : validExercise(input.rankingAnnee);
  const page = Math.max(1, input.productsPage ?? 1);
  const search = input.productSearch?.trim() ?? "";
  const chartExercise = exercises.find((year) => year.id === chartAnnee);

  const [
    revenueGroups,
    expenseGroups,
    chartGroups,
    revenueBalances,
    expenseBalances,
    rankingResult,
    todayRevenueGroups,
    todayExpenseGroups,
    storeRevenueGroups,
    pendingOrdersCount,
    pendingSupplyCount,
    storeList,
    topClientsRaw,
  ] = await Promise.all([
    Commande.aggregate([
      { $match: { ...base, status: { $in: VALID_ORDER_STATUSES } } },
      {
        $group: {
          _id: "$currency",
          amount: { $sum: "$totalAmount" },
          count: { $sum: 1 },
        },
      },
    ]),
    Depense.aggregate([
      { $match: { ...base, status: { $in: VALID_EXPENSE_STATUSES } } },
      {
        $group: {
          _id: "$currency",
          amount: { $sum: "$totalAmount" },
          count: { $sum: 1 },
        },
      },
    ]),
    chartAnnee && chartExercise
      ? Commande.aggregate([
          {
            $match: {
              ...base,
              // Rattachement par exercice (anneeId) : la somme des 12 mois égale le CA de
              // l'exercice affiché dans le bilan. Mois calculé à l'heure de Kinshasa.
              anneeId: oid(chartAnnee),
              status: { $in: VALID_ORDER_STATUSES },
            },
          },
          {
            $group: {
              _id: {
                currency: "$currency",
                month: { $month: { date: "$createdAt", timezone: BUSINESS_TIMEZONE } },
              },
              amount: { $sum: "$totalAmount" },
            },
          },
        ])
      : [],
    Commande.aggregate([
      { $match: { ...base, status: { $in: VALID_ORDER_STATUSES } } },
      {
        $group: {
          _id: { anneeId: "$anneeId", currency: "$currency" },
          amount: { $sum: "$totalAmount" },
          count: { $sum: 1 },
        },
      },
    ]),
    Depense.aggregate([
      { $match: { ...base, status: { $in: VALID_EXPENSE_STATUSES } } },
      {
        $group: {
          _id: { anneeId: "$anneeId", currency: "$currency" },
          amount: { $sum: "$totalAmount" },
          count: { $sum: 1 },
        },
      },
    ]),
    Commande.aggregate([
      {
        $match: {
          ...base,
          ...(rankingAnnee ? { anneeId: oid(rankingAnnee) } : {}),
          status: { $in: VALID_ORDER_STATUSES },
        },
      },
      netRatioStage(),
      { $unwind: "$commandes" },
      ...(currencyMatch.currency
        ? [{ $match: { "commandes.currency": currencyMatch.currency } }]
        : []),
      {
        $group: {
          _id: {
            productId: "$commandes.product",
            currency: "$commandes.currency",
          },
          designation: { $first: "$commandes.designation" },
          code: { $first: "$commandes.code" },
          quantitySold: { $sum: "$commandes.qte" },
          orderIds: { $addToSet: "$_id" },
          // CA net de la remise de la vente, au prorata des lignes (somme = CA des ventes).
          revenue: { $sum: netLineRevenueExpr() },
        },
      },
      { $set: { orderCount: { $size: "$orderIds" } } },
      {
        $sort: {
          "_id.currency": -1,
          revenue: -1,
          quantitySold: -1,
          orderCount: -1,
          designation: 1,
        },
      },
      {
        $setWindowFields: {
          partitionBy: "$_id.currency",
          sortBy: { revenue: -1 },
          output: { rank: { $documentNumber: {} } },
        },
      },
      {
        $facet: {
          items: [
            ...(search
              ? [
                  {
                    $match: {
                      $or: [
                        {
                          designation: {
                            $regex: escapeRegex(search),
                            $options: "i",
                          },
                        },
                        {
                          code: { $regex: escapeRegex(search), $options: "i" },
                        },
                      ],
                    },
                  },
                ]
              : []),
            { $skip: (page - 1) * 10 },
            { $limit: 10 },
            {
              $lookup: {
                from: "products",
                localField: "_id.productId",
                foreignField: "_id",
                as: "product",
              },
            },
            { $set: { product: { $first: "$product" } } },
          ],
          meta: [{ $count: "total" }],
        },
      },
    ]),
    // Today's revenue
    Commande.aggregate([
      {
        $match: {
          ...base,
          status: { $in: VALID_ORDER_STATUSES },
          createdAt: { $gte: todayStart, $lte: todayEnd },
        },
      },
      {
        $group: {
          _id: "$currency",
          amount: { $sum: "$totalAmount" },
          count: { $sum: 1 },
        },
      },
    ]),
    // Today's expenses
    Depense.aggregate([
      {
        $match: {
          ...base,
          status: { $in: VALID_EXPENSE_STATUSES },
          createdAt: { $gte: todayStart, $lte: todayEnd },
        },
      },
      {
        $group: {
          _id: "$currency",
          amount: { $sum: "$totalAmount" },
          count: { $sum: 1 },
        },
      },
    ]),
    // Per-store revenue today (TENANT only)
    scope.accountType === "TENANT"
      ? Commande.aggregate([
          {
            $match: {
              tenantId: oid(scope.tenantId),
              ...currencyMatch,
              status: { $in: VALID_ORDER_STATUSES },
              createdAt: { $gte: todayStart, $lte: todayEnd },
            },
          },
          {
            $group: {
              _id: { shopId: "$shopId", currency: "$currency" },
              amount: { $sum: "$totalAmount" },
              count: { $sum: 1 },
              agentIds: { $addToSet: "$agentId" },
            },
          },
        ])
      : Promise.resolve([]),
    // Pending orders older than 24h
    Commande.countDocuments({
      ...tenantBase,
      status: "PENDING",
      createdAt: { $lt: twentyFourHoursAgo },
    }),
    // Pending supply requests (TENANT only)
    scope.accountType === "TENANT"
      ? SupplyRequest.countDocuments({
          tenantId: oid(scope.tenantId),
          status: "PENDING",
        })
      : Promise.resolve(0),
    // Store list (TENANT only)
    scope.accountType === "TENANT"
      ? Store.find({
          tenantId: oid(scope.tenantId),
          status: { $in: ["ACTIVE", "PENDING_PAYMENT"] },
        })
          .select("_id designation")
          .lean()
      : Promise.resolve([]),
    // Top 5 clients by total revenue
    active
      ? Commande.aggregate([
          {
            $match: {
              ...base,
              anneeId: oid(active.id),
              status: { $in: VALID_ORDER_STATUSES },
            },
          },
          {
            $group: {
              _id: { clientId: "$clientId", currency: "$currency" },
              totalRevenue: { $sum: "$totalAmount" },
              orderCount: { $sum: 1 },
            },
          },
          {
            $setWindowFields: {
              partitionBy: "$_id.currency",
              sortBy: { totalRevenue: -1 },
              output: { rank: { $documentNumber: {} } },
            },
          },
          { $match: { rank: { $lte: 5 } } },
          { $sort: { "_id.currency": -1, totalRevenue: -1 } },
          {
            $lookup: {
              from: "customers",
              localField: "_id.clientId",
              foreignField: "_id",
              as: "customer",
            },
          },
          { $set: { customer: { $first: "$customer" } } },
          { $match: { customer: { $ne: null } } },
        ])
      : [],
  ]);

  const shownCurrencies = preference === "ALL" ? ["USD", "CDF"] : [preference];
  const chart = shownCurrencies.map((currency) => ({
    name: `CA ${currency}`,
    currency,
    data: Array.from(
      { length: 12 },
      (_, index) =>
        roundMoney(
          chartGroups.find(
            (row) => row._id.currency === currency && row._id.month === index + 1,
          )?.amount ?? 0,
          currency,
        ),
    ),
  }));
  const balances: ExerciseBalance[] = exercises.map((year) => {
    const currencies = shownCurrencies.map((currency) => {
      const revenue =
        revenueBalances.find(
          (row) =>
            row._id.anneeId?.toString() === year.id &&
            row._id.currency === currency,
        )?.amount ?? 0;
      const expenses =
        expenseBalances.find(
          (row) =>
            row._id.anneeId?.toString() === year.id &&
            row._id.currency === currency,
        )?.amount ?? 0;
      return {
        currency,
        revenue: roundMoney(revenue, currency),
        expenses: roundMoney(expenses, currency),
        result: roundMoney(revenue - expenses, currency),
      };
    });
    return {
      anneeId: year.id,
      slug: year.slug,
      label: year.label,
      currencies,
      transactionCount: revenueBalances
        .filter((row) => row._id.anneeId?.toString() === year.id)
        .reduce((sum, row) => sum + row.count, 0),
      expenseCount: expenseBalances
        .filter((row) => row._id.anneeId?.toString() === year.id)
        .reduce((sum, row) => sum + row.count, 0),
    };
  });
  const ranking = rankingResult[0] ?? { items: [], meta: [] };
  const totalItems = ranking.meta[0]?.total ?? 0;

  // Today metrics
  const today = {
    revenue: {
      totals: (todayRevenueGroups as any[]).map((row) => ({
        currency: row._id as string,
        amount: roundMoney(row.amount as number, row._id as string),
      })),
      transactionCount: (todayRevenueGroups as any[]).reduce(
        (sum, row) => sum + (row.count as number),
        0,
      ),
    },
    expenses: {
      totals: (todayExpenseGroups as any[]).map((row) => ({
        currency: row._id as string,
        amount: roundMoney(row.amount as number, row._id as string),
      })),
      expenseCount: (todayExpenseGroups as any[]).reduce(
        (sum, row) => sum + (row.count as number),
        0,
      ),
    },
  };

  // Per-store metrics (TENANT only)
  const stores: StoreMetric[] = (storeList as any[]).map((store) => {
    const sid = store._id.toString();
    const groups = (storeRevenueGroups as any[]).filter(
      (row) => row._id.shopId?.toString() === sid,
    );
    const todayRevenue = groups.map((row) => ({
      currency: row._id.currency as string,
      amount: roundMoney(row.amount as number, row._id.currency as string),
    }));
    const todayOrderCount = groups.reduce(
      (sum: number, row) => sum + (row.count as number),
      0,
    );
    const agentSet = new Set<string>(
      groups.flatMap((row) =>
        (row.agentIds as any[]).map((id) => id.toString()),
      ),
    );
    return {
      storeId: sid,
      designation: store.designation as string,
      todayRevenue,
      todayOrderCount,
      activeSalersToday: agentSet.size,
    };
  });

  // Alerts
  const alerts: DashboardAlert[] = [];
  if ((pendingOrdersCount as number) > 0) {
    alerts.push({
      type: "pending_orders",
      message: `${pendingOrdersCount} commande(s) en attente depuis plus de 24h`,
      count: pendingOrdersCount as number,
    });
  }
  if ((pendingSupplyCount as number) > 0) {
    alerts.push({
      type: "supply_requests",
      message: `${pendingSupplyCount} demande(s) d'approvisionnement en attente de validation`,
      count: pendingSupplyCount as number,
    });
  }

  const topClients: TopClientItem[] = (topClientsRaw as any[])
    .filter((row) => row?.customer?._id)
    .map((row) => ({
      clientId: row._id.clientId.toString(),
      name: (row.customer.name as string) ?? "Client",
      phone: (row.customer.phone as string) ?? "",
      totalRevenue: roundMoney((row.totalRevenue as number) ?? 0, row._id.currency as string),
      currency: (row._id.currency as string) ?? "CDF",
      orderCount: (row.orderCount as number) ?? 0,
    }));

  return {
    scope: scope.accountType,
    metrics: {
      revenue: {
        totals: revenueGroups.map((row) => ({
          currency: row._id,
          amount: roundMoney(row.amount, row._id),
        })),
        transactionCount: revenueGroups.reduce(
          (sum, row) => sum + row.count,
          0,
        ),
      },
      expenses: {
        totals: expenseGroups.map((row) => ({
          currency: row._id,
          amount: roundMoney(row.amount, row._id),
        })),
        expenseCount: expenseGroups.reduce((sum, row) => sum + row.count, 0),
      },
    },
    today,
    stores,
    alerts,
    topClients,
    exercises,
    selectedChartExercise: chartAnnee,
    selectedTargetExercise: targetAnnee,
    selectedRankingExercise: rankingAnnee,
    chart,
    balances,
    ranking: {
      items: ranking.items
        .filter((row: any) => row?._id?.productId)
        .map((row: any) => ({
          productId: row._id.productId.toString(),
          rank: row.rank,
          designation: row.designation ?? "Produit historique",
          code: row.code ?? "",
          category: row.product?.categorie ?? "Non classé",
          photo: row.product?.photos?.[0]?.url ?? null,
          quantitySold: row.quantitySold ?? 0,
          orderCount: row.orderCount ?? 0,
          revenue: roundMoney(row.revenue ?? 0, row._id.currency ?? "CDF"),
          currency: row._id.currency ?? "CDF",
        })),
      page,
      limit: 10,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / 10)),
      search,
    },
  };
}
