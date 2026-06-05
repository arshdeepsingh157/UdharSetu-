import { Router, type IRouter } from "express";
import {
  db,
  customersTable,
  transactionsTable,
  transactionItemsTable,
  paymentsTable,
  productsTable,
  returnsTable,
} from "@workspace/db";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import {
  ListCustomersQueryParams,
  CreateCustomerBody,
  UpdateCustomerBody,
  GetCustomerParams,
  UpdateCustomerParams,
  DeleteCustomerParams,
  ReturnCustomerItemsParams,
  ReturnCustomerItemsBody,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";
import {
  serializeCustomer,
  serializeTransaction,
  serializeTransactionItem,
  serializePayment,
  serializeReturnItem,
} from "../lib/serializers";

const router: IRouter = Router();

router.get("/customers", requireAuth, async (req, res) => {
  const parsed = ListCustomersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query" });
    return;
  }
  const { q } = parsed.data;
  const where = q && q.trim()
    ? or(
        ilike(customersTable.name, `%${q.trim()}%`),
        ilike(customersTable.phone, `%${q.trim()}%`),
      )
    : undefined;
  const rows = await db
    .select()
    .from(customersTable)
    .where(where)
    .orderBy(desc(customersTable.createdAt));
  res.json(rows.map(serializeCustomer));
});

router.get("/customers/:id", requireAuth, async (req, res) => {
  const parsed = GetCustomerParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const id = parsed.data.id;
  const [customer] = await db
    .select()
    .from(customersTable)
    .where(eq(customersTable.id, id));
  if (!customer) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const txs = await db
    .select({
      tx: transactionsTable,
      itemsCount: sql<number>`count(transaction_items.id)::int`,
    })
    .from(transactionsTable)
    .leftJoin(
      sql`transaction_items`,
      sql`transaction_items.transaction_id = ${transactionsTable.id}`,
    )
    .where(eq(transactionsTable.customerId, id))
    .groupBy(transactionsTable.id)
    .orderBy(desc(transactionsTable.createdAt));

  // Fetch line items for all transactions
  const txIds = txs.map((r) => r.tx.id);
  const allItems =
    txIds.length > 0
      ? await db
          .select()
          .from(transactionItemsTable)
          .where(sql`${transactionItemsTable.transactionId} = ANY(ARRAY[${sql.join(txIds.map((i) => sql`${i}`), sql`, `)}]::int[])`)
      : [];

  const itemsByTxId = new Map<number, typeof allItems>();
  for (const item of allItems) {
    const arr = itemsByTxId.get(item.transactionId) ?? [];
    arr.push(item);
    itemsByTxId.set(item.transactionId, arr);
  }

  const pays = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.customerId, id))
    .orderBy(desc(paymentsTable.createdAt));

  const returns = await db
    .select()
    .from(returnsTable)
    .where(eq(returnsTable.customerId, id))
    .orderBy(desc(returnsTable.createdAt));

  res.json({
    customer: serializeCustomer(customer),
    transactions: txs.map((r) => ({
      ...serializeTransaction(r.tx, {
        customerName: customer.name,
        itemsCount: Number(r.itemsCount) || 0,
      }),
      items: (itemsByTxId.get(r.tx.id) ?? []).map(serializeTransactionItem),
    })),
    payments: pays.map(serializePayment),
    returns: returns.map(serializeReturnItem),
  });
});

router.post("/customers", requireAuth, async (req, res) => {
  const parsed = CreateCustomerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const data = parsed.data;
  try {
    const [row] = await db
      .insert(customersTable)
      .values({
        name: data.name,
        phone: data.phone,
        email: data.email ?? null,
        notes: data.notes ?? null,
      })
      .returning();
    res.json(serializeCustomer(row));
  } catch (err) {
    req.log.error({ err }, "create customer failed");
    res.status(409).json({ error: "Phone already exists" });
  }
});

router.put("/customers/:id", requireAuth, async (req, res) => {
  const params = UpdateCustomerParams.safeParse(req.params);
  const body = UpdateCustomerBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const data = body.data;
  const [row] = await db
    .update(customersTable)
    .set({
      name: data.name,
      phone: data.phone,
      email: data.email ?? null,
      notes: data.notes ?? null,
      updatedAt: new Date(),
    })
    .where(eq(customersTable.id, params.data.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(serializeCustomer(row));
});

router.delete("/customers/:id", requireAuth, async (req, res) => {
  const params = DeleteCustomerParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  await db.delete(customersTable).where(eq(customersTable.id, params.data.id));
  res.json({ success: true });
});

router.post("/customers/:id/return", requireAuth, async (req, res) => {
  const params = ReturnCustomerItemsParams.safeParse(req.params);
  const body = ReturnCustomerItemsBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const customerId = params.data.id;
  const { items, note } = body.data;

  try {
    await db.transaction(async (tx) => {
      const [customer] = await tx
        .select()
        .from(customersTable)
        .where(eq(customersTable.id, customerId));
      if (!customer) throw new Error("Customer not found");

      let totalRefund = 0;
      for (const item of items) {
        const [product] = await tx
          .select()
          .from(productsTable)
          .where(eq(productsTable.id, item.productId));
        if (!product) throw new Error(`Product ${item.productId} not found`);

        const unitPrice = item.unitPrice ?? Number(product.price);
        const lineTotal = unitPrice * item.quantity;
        totalRefund += lineTotal;

        await tx.insert(returnsTable).values({
          customerId,
          productId: item.productId,
          productName: product.name,
          quantity: item.quantity,
          unitPrice: String(unitPrice),
          lineTotal: String(lineTotal),
          note: note ?? null,
        });

        // Restore stock
        await tx
          .update(productsTable)
          .set({ stock: sql`${productsTable.stock} + ${item.quantity}` })
          .where(eq(productsTable.id, item.productId));
      }

      // Reduce customer credit by refund amount (min 0)
      await tx
        .update(customersTable)
        .set({
          totalCredit: sql`GREATEST(${customersTable.totalCredit} - ${totalRefund}, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(customersTable.id, customerId));

      // If credit drops to 0, close any open transactions
      const [updatedCustomer] = await tx
        .select()
        .from(customersTable)
        .where(eq(customersTable.id, customerId));
      if (Number(updatedCustomer.totalCredit) <= 0) {
        await tx
          .update(transactionsTable)
          .set({ status: "closed" })
          .where(
            and(
              eq(transactionsTable.customerId, customerId),
              eq(transactionsTable.status, "open"),
            ),
          );
      }
    });

    // Re-fetch full customer detail
    const [customer] = await db
      .select()
      .from(customersTable)
      .where(eq(customersTable.id, customerId));

    const txs = await db
      .select({
        tx: transactionsTable,
        itemsCount: sql<number>`count(transaction_items.id)::int`,
      })
      .from(transactionsTable)
      .leftJoin(
        sql`transaction_items`,
        sql`transaction_items.transaction_id = ${transactionsTable.id}`,
      )
      .where(eq(transactionsTable.customerId, customerId))
      .groupBy(transactionsTable.id)
      .orderBy(desc(transactionsTable.createdAt));

    const txIds = txs.map((r) => r.tx.id);
    const allItems =
      txIds.length > 0
        ? await db
            .select()
            .from(transactionItemsTable)
            .where(sql`${transactionItemsTable.transactionId} = ANY(ARRAY[${sql.join(txIds.map((i) => sql`${i}`), sql`, `)}]::int[])`)
        : [];

    const itemsByTxId = new Map<number, typeof allItems>();
    for (const item of allItems) {
      const arr = itemsByTxId.get(item.transactionId) ?? [];
      arr.push(item);
      itemsByTxId.set(item.transactionId, arr);
    }

    const pays = await db
      .select()
      .from(paymentsTable)
      .where(eq(paymentsTable.customerId, customerId))
      .orderBy(desc(paymentsTable.createdAt));

    const returnsData = await db
      .select()
      .from(returnsTable)
      .where(eq(returnsTable.customerId, customerId))
      .orderBy(desc(returnsTable.createdAt));

    res.json({
      customer: serializeCustomer(customer),
      transactions: txs.map((r) => ({
        ...serializeTransaction(r.tx, {
          customerName: customer.name,
          itemsCount: Number(r.itemsCount) || 0,
        }),
        items: (itemsByTxId.get(r.tx.id) ?? []).map(serializeTransactionItem),
      })),
      payments: pays.map(serializePayment),
      returns: returnsData.map(serializeReturnItem),
    });
  } catch (err) {
    req.log.error({ err }, "return items failed");
    res.status(500).json({ error: "Return failed" });
  }
});

router.get("/customers/export/csv", requireAuth, async (_req, res) => {  const rows = await db
    .select()
    .from(customersTable)
    .orderBy(customersTable.name);

  const lines = [
    "id,name,phone,email,totalCredit,createdAt",
    ...rows.map((r) =>
      [
        r.id,
        `"${(r.name ?? "").replace(/"/g, '""')}"`,
        r.phone,
        r.email ?? "",
        r.totalCredit,
        r.createdAt.toISOString().slice(0, 10),
      ].join(","),
    ),
  ];

  res.setHeader("Content-Type", "text/csv");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="customers-${new Date().toISOString().slice(0, 10)}.csv"`,
  );
  res.send(lines.join("\n"));
});

export default router;
void and;