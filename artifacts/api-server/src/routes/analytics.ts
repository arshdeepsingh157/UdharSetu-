import { Router, type IRouter } from "express";
import {
  db,
  productsTable,
  customersTable,
  transactionsTable,
  transactionItemsTable,
  paymentsTable,
} from "@workspace/db";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import {
  GetSalesTrendQueryParams,
  GetTopProductsQueryParams,
  GetRecentActivityQueryParams,
  GetTopDebtorsQueryParams,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";
import { num, serializeCustomer } from "../lib/serializers";

const router: IRouter = Router();

function startOfTodayUTC(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
function startOfMonth(): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

router.get("/analytics/summary", requireAuth, async (_req, res) => {
  const today = startOfTodayUTC();
  const monthStart = startOfMonth();

  const [todayAgg] = await db
    .select({
      sales: sql<string>`COALESCE(SUM(${transactionsTable.totalAmount}), 0)`,
      count: sql<number>`COUNT(*)::int`,
    })
    .from(transactionsTable)
    .where(gte(transactionsTable.createdAt, today));

  const [todayProfitAgg] = await db
    .select({
      profit: sql<string>`COALESCE(SUM(${transactionItemsTable.lineTotal} - (${transactionItemsTable.costPrice} * ${transactionItemsTable.quantity})), 0)`,
    })
    .from(transactionItemsTable)
    .innerJoin(
      transactionsTable,
      eq(transactionItemsTable.transactionId, transactionsTable.id),
    )
    .where(gte(transactionsTable.createdAt, today));

  const [monthAgg] = await db
    .select({
      sales: sql<string>`COALESCE(SUM(${transactionsTable.totalAmount}), 0)`,
      count: sql<number>`COUNT(*)::int`,
    })
    .from(transactionsTable)
    .where(gte(transactionsTable.createdAt, monthStart));

  const [monthProfitAgg] = await db
    .select({
      profit: sql<string>`COALESCE(SUM(${transactionItemsTable.lineTotal} - (${transactionItemsTable.costPrice} * ${transactionItemsTable.quantity})), 0)`,
    })
    .from(transactionItemsTable)
    .innerJoin(
      transactionsTable,
      eq(transactionItemsTable.transactionId, transactionsTable.id),
    )
    .where(gte(transactionsTable.createdAt, monthStart));

  const [cashMonth] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${transactionsTable.totalAmount}), 0)`,
    })
    .from(transactionsTable)
    .where(
      and(
        gte(transactionsTable.createdAt, monthStart),
        eq(transactionsTable.type, "cash"),
      ),
    );

  const [creditMonth] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${transactionsTable.totalAmount}), 0)`,
    })
    .from(transactionsTable)
    .where(
      and(
        gte(transactionsTable.createdAt, monthStart),
        eq(transactionsTable.type, "credit"),
      ),
    );

  const [productsCount] = await db
    .select({ c: sql<number>`COUNT(*)::int` })
    .from(productsTable);
  const [customersCount] = await db
    .select({ c: sql<number>`COUNT(*)::int` })
    .from(customersTable);
  const [outstanding] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${customersTable.totalCredit}), 0)`,
    })
    .from(customersTable);
  const [lowStock] = await db
    .select({ c: sql<number>`COUNT(*)::int` })
    .from(productsTable)
    .where(
      sql`${productsTable.stock} <= ${productsTable.lowStockThreshold}`,
    );

  res.json({
    todaySales: num(todayAgg.sales),
    todayProfit: num(todayProfitAgg.profit),
    todayTransactions: Number(todayAgg.count) || 0,
    monthSales: num(monthAgg.sales),
    monthProfit: num(monthProfitAgg.profit),
    monthTransactions: Number(monthAgg.count) || 0,
    totalProducts: Number(productsCount.c) || 0,
    totalCustomers: Number(customersCount.c) || 0,
    totalCreditOutstanding: num(outstanding.total),
    lowStockCount: Number(lowStock.c) || 0,
    cashSalesMonth: num(cashMonth.total),
    creditSalesMonth: num(creditMonth.total),
  });
});

router.get("/analytics/sales-trend", requireAuth, async (req, res) => {
  const parsed = GetSalesTrendQueryParams.safeParse(req.query);
  const days = parsed.success ? parsed.data.days ?? 30 : 30;

  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  const rows = await db
    .select({
      date: sql<string>`TO_CHAR(DATE_TRUNC('day', ${transactionsTable.createdAt}), 'YYYY-MM-DD')`,
      sales: sql<string>`COALESCE(SUM(${transactionsTable.totalAmount}), 0)`,
      transactions: sql<number>`COUNT(${transactionsTable.id})::int`,
    })
    .from(transactionsTable)
    .where(gte(transactionsTable.createdAt, since))
    .groupBy(sql`DATE_TRUNC('day', ${transactionsTable.createdAt})`)
    .orderBy(sql`DATE_TRUNC('day', ${transactionsTable.createdAt})`);

  const profitRows = await db
    .select({
      date: sql<string>`TO_CHAR(DATE_TRUNC('day', ${transactionsTable.createdAt}), 'YYYY-MM-DD')`,
      profit: sql<string>`COALESCE(SUM(${transactionItemsTable.lineTotal} - (${transactionItemsTable.costPrice} * ${transactionItemsTable.quantity})), 0)`,
    })
    .from(transactionItemsTable)
    .innerJoin(
      transactionsTable,
      eq(transactionItemsTable.transactionId, transactionsTable.id),
    )
    .where(gte(transactionsTable.createdAt, since))
    .groupBy(sql`DATE_TRUNC('day', ${transactionsTable.createdAt})`);

  const profitMap = new Map(profitRows.map((r) => [r.date, num(r.profit)]));

  const byDate = new Map(
    rows.map((r) => [
      r.date,
      {
        date: r.date,
        sales: num(r.sales),
        transactions: Number(r.transactions) || 0,
        profit: profitMap.get(r.date) ?? 0,
      },
    ]),
  );

  const out: { date: string; sales: number; profit: number; transactions: number }[] = [];
  const cursor = new Date(since);
  for (let i = 0; i < days; i++) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    out.push(byDate.get(key) ?? { date: key, sales: 0, profit: 0, transactions: 0 });
    cursor.setDate(cursor.getDate() + 1);
  }
  res.json(out);
});

router.get("/analytics/top-products", requireAuth, async (req, res) => {
  const parsed = GetTopProductsQueryParams.safeParse(req.query);
  const limit = parsed.success ? parsed.data.limit ?? 5 : 5;

  const rows = await db
    .select({
      productId: transactionItemsTable.productId,
      name: transactionItemsTable.productName,
      unitsSold: sql<number>`COALESCE(SUM(${transactionItemsTable.quantity}), 0)::int`,
      revenue: sql<string>`COALESCE(SUM(${transactionItemsTable.lineTotal}), 0)`,
    })
    .from(transactionItemsTable)
    .groupBy(
      transactionItemsTable.productId,
      transactionItemsTable.productName,
    )
    .orderBy(
      desc(sql`SUM(${transactionItemsTable.quantity})`),
    )
    .limit(limit);

  res.json(
    rows.map((r) => ({
      productId: r.productId,
      name: r.name,
      unitsSold: Number(r.unitsSold) || 0,
      revenue: num(r.revenue),
    })),
  );
});

router.get("/analytics/recent-activity", requireAuth, async (req, res) => {
  const parsed = GetRecentActivityQueryParams.safeParse(req.query);
  const limit = parsed.success ? parsed.data.limit ?? 10 : 10;

  const txs = await db
    .select({
      tx: transactionsTable,
      customerName: customersTable.name,
    })
    .from(transactionsTable)
    .leftJoin(
      customersTable,
      eq(transactionsTable.customerId, customersTable.id),
    )
    .orderBy(desc(transactionsTable.createdAt))
    .limit(limit);

  const pays = await db
    .select({
      pay: paymentsTable,
      customerName: customersTable.name,
    })
    .from(paymentsTable)
    .innerJoin(
      customersTable,
      eq(paymentsTable.customerId, customersTable.id),
    )
    .orderBy(desc(paymentsTable.createdAt))
    .limit(limit);

  type Item = {
    id: string;
    kind: "sale" | "payment";
    label: string;
    sublabel: string | null;
    amount: number;
    createdAt: string;
  };

  const items: Item[] = [];
  for (const r of txs) {
    items.push({
      id: `t-${r.tx.id}`,
      kind: "sale",
      label:
        r.tx.type === "credit" && r.customerName
          ? `Credit sale to ${r.customerName}`
          : r.tx.type === "credit"
            ? "Credit sale"
            : "Cash sale",
      sublabel: r.customerName,
      amount: num(r.tx.totalAmount),
      createdAt: r.tx.createdAt.toISOString(),
    });
  }
  for (const r of pays) {
    items.push({
      id: `p-${r.pay.id}`,
      kind: "payment",
      label: `Payment from ${r.customerName}`,
      sublabel: r.customerName,
      amount: num(r.pay.amount),
      createdAt: r.pay.createdAt.toISOString(),
    });
  }
  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  res.json(items.slice(0, limit));
});

router.get("/analytics/top-debtors", requireAuth, async (req, res) => {
  const parsed = GetTopDebtorsQueryParams.safeParse(req.query);
  const limit = parsed.success ? parsed.data.limit ?? 5 : 5;

  const rows = await db
    .select()
    .from(customersTable)
    .where(sql`${customersTable.totalCredit} > 0`)
    .orderBy(desc(customersTable.totalCredit))
    .limit(limit);
  res.json(rows.map(serializeCustomer));
});

export default router;
