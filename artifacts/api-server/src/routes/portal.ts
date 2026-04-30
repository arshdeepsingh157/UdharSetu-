import { Router, type IRouter } from "express";
import { db, customersTable, transactionsTable, paymentsTable } from "@workspace/db";
import { desc, eq, sql } from "drizzle-orm";
import { PortalLookupQueryParams } from "@workspace/api-zod";
import {
  serializeCustomer,
  serializePayment,
  serializeTransaction,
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
  const pays = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.customerId, customer.id))
    .orderBy(desc(paymentsTable.createdAt));
  res.json({
    customer: serializeCustomer(customer),
    transactions: txs.map((r) =>
      serializeTransaction(r.tx, {
        customerName: customer.name,
        itemsCount: Number(r.itemsCount) || 0,
      }),
    ),
    payments: pays.map(serializePayment),
  });
});

export default router;
