import { Router, type IRouter } from "express";
import {
  db,
  productsTable,
  customersTable,
  transactionsTable,
  transactionItemsTable,
} from "@workspace/db";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { CreateBillBody } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";
import { num, serializeTransaction } from "../lib/serializers";

const router: IRouter = Router();

router.post("/billing/create", requireAuth, async (req, res) => {
  const parsed = CreateBillBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { items, type, paymentMethod, customerId, discount } = parsed.data;
  const discountAmt = discount ?? 0;

  if (type === "credit" && !customerId) {
    res.status(400).json({ error: "Credit sale requires a customer" });
    return;
  }

  try {
    const result = await db.transaction(async (tx) => {
      const productIds = items.map((i) => i.productId);
      const products = await tx
        .select()
        .from(productsTable)
        .where(inArray(productsTable.id, productIds));
      const productMap = new Map(products.map((p) => [p.id, p]));

      let subtotal = 0;
      const itemRows: {
        productId: number;
        productName: string;
        quantity: number;
        unitPrice: string;
        costPrice: string;
        lineTotal: string;
      }[] = [];

      for (const item of items) {
        const product = productMap.get(item.productId);
        if (!product) throw new Error(`Product ${item.productId} not found`);
        if (product.stock < item.quantity)
          throw new Error(`Insufficient stock for ${product.name}`);
        const price = num(product.price);
        const lineTotal = price * item.quantity;
        subtotal += lineTotal;
        itemRows.push({
          productId: product.id,
          productName: product.name,
          quantity: item.quantity,
          unitPrice: String(price),
          costPrice: String(num(product.costPrice)),
          lineTotal: String(lineTotal),
        });
      }

      const total = Math.max(0, subtotal - discountAmt);

      let validatedCustomerId: number | null = null;
      if (customerId != null) {
        const [c] = await tx
          .select()
          .from(customersTable)
          .where(eq(customersTable.id, customerId));
        if (!c) throw new Error("Customer not found");
        validatedCustomerId = c.id;
      }

      let transaction: typeof transactionsTable.$inferSelect;
      let totalItemsCount = itemRows.length;

      if (type === "credit" && validatedCustomerId != null) {
        // Find existing open credit transaction for this customer
        const [openTx] = await tx
          .select()
          .from(transactionsTable)
          .where(
            and(
              eq(transactionsTable.customerId, validatedCustomerId),
              eq(transactionsTable.type, "credit"),
              eq(transactionsTable.status, "open"),
            ),
          )
          .orderBy(desc(transactionsTable.createdAt))
          .limit(1);

        if (openTx) {
          // Append items to existing open transaction, update totals
          await tx
            .insert(transactionItemsTable)
            .values(itemRows.map((r) => ({ ...r, transactionId: openTx.id })));

          const newSubtotal = num(openTx.subtotal) + subtotal;
          const newDiscount = num(openTx.discount) + discountAmt;
          const newTotal = Math.max(0, newSubtotal - newDiscount);

          const [updated] = await tx
            .update(transactionsTable)
            .set({
              subtotal: String(newSubtotal),
              discount: String(newDiscount),
              totalAmount: String(newTotal),
            })
            .where(eq(transactionsTable.id, openTx.id))
            .returning();
          transaction = updated;

          // Count all items now in this transaction
          const countResult = await tx
            .select({ cnt: sql<number>`count(*)::int` })
            .from(transactionItemsTable)
            .where(eq(transactionItemsTable.transactionId, openTx.id));
          totalItemsCount = Number(countResult[0]?.cnt ?? 0);
        } else {
          // Create new open credit transaction
          const [newTx] = await tx
            .insert(transactionsTable)
            .values({
              customerId: validatedCustomerId,
              type,
              paymentMethod: null,
              status: "open",
              subtotal: String(subtotal),
              discount: String(discountAmt),
              totalAmount: String(total),
            })
            .returning();
          transaction = newTx;
          await tx
            .insert(transactionItemsTable)
            .values(itemRows.map((r) => ({ ...r, transactionId: newTx.id })));
        }
      } else {
        // Cash transaction — always new, always closed
        const [newTx] = await tx
          .insert(transactionsTable)
          .values({
            customerId: validatedCustomerId,
            type,
            paymentMethod: type === "cash" ? (paymentMethod ?? "cash") : null,
            status: "closed",
            subtotal: String(subtotal),
            discount: String(discountAmt),
            totalAmount: String(total),
          })
          .returning();
        transaction = newTx;
        await tx
          .insert(transactionItemsTable)
          .values(itemRows.map((r) => ({ ...r, transactionId: newTx.id })));
      }

      for (const item of items) {
        await tx
          .update(productsTable)
          .set({
            stock: sql`${productsTable.stock} - ${item.quantity}`,
            updatedAt: new Date(),
          })
          .where(eq(productsTable.id, item.productId));
      }

      if (type === "credit" && validatedCustomerId != null) {
        await tx
          .update(customersTable)
          .set({
            totalCredit: sql`${customersTable.totalCredit} + ${total}`,
            updatedAt: new Date(),
          })
          .where(eq(customersTable.id, validatedCustomerId));
      }

      let customerName: string | null = null;
      if (validatedCustomerId != null) {
        const [c] = await tx
          .select()
          .from(customersTable)
          .where(eq(customersTable.id, validatedCustomerId));
        customerName = c?.name ?? null;
      }

      return { transaction, customerName, itemsCount: totalItemsCount };
    });

    res.json(
      serializeTransaction(result.transaction, {
        customerName: result.customerName,
        itemsCount: result.itemsCount,
      }),
    );
  } catch (err) {
    req.log.error({ err }, "billing create failed");
    const message = err instanceof Error ? err.message : "Failed to create bill";
    res.status(400).json({ error: message });
  }
});

export default router;
