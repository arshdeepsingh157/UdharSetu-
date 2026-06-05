import { Router, type IRouter } from "express";
import {
  db,
  transactionsTable,
  transactionItemsTable,
  customersTable,
  paymentsTable,
} from "@workspace/db";
import { and, desc, eq, sql } from "drizzle-orm";import {
  ListTransactionsQueryParams,
  GetTransactionParams,
  RecordCustomerPaymentParams,
  RecordCustomerPaymentBody,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";
import {
  serializeCustomer,
  serializePayment,
  serializeTransaction,
  serializeTransactionItem,
} from "../lib/serializers";

const router: IRouter = Router();

router.get("/transactions", requireAuth, async (req, res) => {
  const parsed = ListTransactionsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query" });
    return;
  }
  const { customerId, type, limit } = parsed.data;
  const conds = [];
  if (customerId != null) conds.push(eq(transactionsTable.customerId, customerId));
  if (type) conds.push(eq(transactionsTable.type, type));

  const rows = await db
    .select({
      tx: transactionsTable,
      customerName: customersTable.name,
      itemsCount: sql<number>`(select count(*) from transaction_items where transaction_id = ${transactionsTable.id})`,
    })
    .from(transactionsTable)
    .leftJoin(
      customersTable,
      eq(transactionsTable.customerId, customersTable.id),
    )
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(transactionsTable.createdAt))
    .limit(limit ?? 50);

  res.json(
    rows.map((r) =>
      serializeTransaction(r.tx, {
        customerName: r.customerName,
        itemsCount: Number(r.itemsCount) || 0,
      }),
    ),
  );
});

router.get("/transactions/:id", requireAuth, async (req, res) => {
  const parsed = GetTransactionParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [row] = await db
    .select({
      tx: transactionsTable,
      customerName: customersTable.name,
    })
    .from(transactionsTable)
    .leftJoin(
      customersTable,
      eq(transactionsTable.customerId, customersTable.id),
    )
    .where(eq(transactionsTable.id, parsed.data.id));
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const items = await db
    .select()
    .from(transactionItemsTable)
    .where(eq(transactionItemsTable.transactionId, parsed.data.id));
  res.json({
    transaction: serializeTransaction(row.tx, {
      customerName: row.customerName,
      itemsCount: items.length,
    }),
    items: items.map(serializeTransactionItem),
  });
});

router.post("/customers/:id/payment", requireAuth, async (req, res) => {
  const params = RecordCustomerPaymentParams.safeParse(req.params);
  const body = RecordCustomerPaymentBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const id = params.data.id;
  const { amount, method, note } = body.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [c] = await tx
        .select()
        .from(customersTable)
        .where(eq(customersTable.id, id));
      if (!c) throw new Error("Customer not found");

      await tx.insert(paymentsTable).values({
        customerId: id,
        amount: String(amount),
        method: method ?? "cash",
        note: note ?? null,
      });

      const [updated] = await tx
        .update(customersTable)
        .set({
          totalCredit: sql`GREATEST(${customersTable.totalCredit} - ${amount}, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(customersTable.id, id))
        .returning();

      // If credit is now zero, close all open transactions for this customer
      if (Number(updated.totalCredit) <= 0) {
        await tx
          .update(transactionsTable)
          .set({ status: "closed" })
          .where(
            and(
              eq(transactionsTable.customerId, id),
              eq(transactionsTable.status, "open"),
            ),
          );
      }

      return updated;
    });

    const txs = await db
      .select({
        tx: transactionsTable,
        itemsCount: sql<number>`(select count(*) from transaction_items where transaction_id = ${transactionsTable.id})`,
      })
      .from(transactionsTable)
      .where(eq(transactionsTable.customerId, id))
      .orderBy(desc(transactionsTable.createdAt));
    const pays = await db
      .select()
      .from(paymentsTable)
      .where(eq(paymentsTable.customerId, id))
      .orderBy(desc(paymentsTable.createdAt));

    res.json({
      customer: serializeCustomer(result),
      transactions: txs.map((r) =>
        serializeTransaction(r.tx, {
          customerName: result.name,
          itemsCount: Number(r.itemsCount) || 0,
        }),
      ),
      payments: pays.map(serializePayment),
    });
  } catch (err) {
    req.log.error({ err }, "payment failed");
    const message = err instanceof Error ? err.message : "Failed";
    res.status(400).json({ error: message });
  }
});

export default router;
