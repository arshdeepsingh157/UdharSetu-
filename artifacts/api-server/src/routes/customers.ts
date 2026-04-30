import { Router, type IRouter } from "express";
import { db, customersTable, transactionsTable, paymentsTable } from "@workspace/db";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import {
  ListCustomersQueryParams,
  CreateCustomerBody,
  UpdateCustomerBody,
  GetCustomerParams,
  UpdateCustomerParams,
  DeleteCustomerParams,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";
import {
  serializeCustomer,
  serializeTransaction,
  serializePayment,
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
      itemsCount: sql<number>`count(*)::int`,
    })
    .from(transactionsTable)
    .leftJoin(
      sql`transaction_items`,
      sql`transaction_items.transaction_id = ${transactionsTable.id}`,
    )
    .where(eq(transactionsTable.customerId, id))
    .groupBy(transactionsTable.id)
    .orderBy(desc(transactionsTable.createdAt));
  const pays = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.customerId, id))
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

export default router;
void and;
