import { Router, type IRouter } from "express";
import {
  db,
  customersTable,
  transactionsTable,
  transactionItemsTable,
  paymentsTable,
  returnsTable,
} from "@workspace/db";
import { desc, eq, sql } from "drizzle-orm";
import { PortalLookupQueryParams, PortalPayBody } from "@workspace/api-zod";
import {
  serializeCustomer,
  serializePayment,
  serializeTransaction,
  serializeTransactionItem,
  serializeReturnItem,
} from "../lib/serializers";

const router: IRouter = Router();

router.get("/portal/lookup", async (req, res) => {
  const parsed = PortalLookupQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid phone" });
    return;
  }
  const phone = parsed.data.phone.trim();
  if (!phone) {
    res.status(400).json({ error: "Phone required" });
    return;
  }
  const [customer] = await db
    .select()
    .from(customersTable)
    .where(eq(customersTable.phone, phone));
  if (!customer) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }
  const txs = await db
    .select({
      tx: transactionsTable,
      itemsCount: sql<number>`(select count(*) from transaction_items where transaction_id = ${transactionsTable.id})`,
    })
    .from(transactionsTable)
    .where(eq(transactionsTable.customerId, customer.id))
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
    .where(eq(paymentsTable.customerId, customer.id))
    .orderBy(desc(paymentsTable.createdAt));

  const returns = await db
    .select()
    .from(returnsTable)
    .where(eq(returnsTable.customerId, customer.id))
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

router.post("/portal/pay", async (req, res) => {
  const parsed = PortalPayBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
    return;
  }
  const { phone, amount, method } = parsed.data;

  const [customer] = await db
    .select()
    .from(customersTable)
    .where(eq(customersTable.phone, phone));
  if (!customer) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }
  if (amount > customer.totalCredit) {
    res.status(400).json({ error: "Payment amount exceeds outstanding balance" });
    return;
  }

  const note = `Online payment via ${method.toUpperCase()}`;
  await db.insert(paymentsTable).values({
    customerId: customer.id,
    amount: String(amount),
    method,
    note,
  });
  await db
    .update(customersTable)
    .set({ totalCredit: sql`${customersTable.totalCredit} - ${amount}` })
    .where(eq(customersTable.id, customer.id));

  const [updated] = await db.select().from(customersTable).where(eq(customersTable.id, customer.id));
  res.json({ customer: serializeCustomer(updated), paid: amount, method });
});

export default router;
