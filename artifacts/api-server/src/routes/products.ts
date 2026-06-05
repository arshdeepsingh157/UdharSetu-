import { Router, type IRouter } from "express";
import { db, productsTable, stockAdjustmentsTable } from "@workspace/db";
import { and, desc, eq, ilike, lte, sql } from "drizzle-orm";
import {
  ListProductsQueryParams,
  CreateProductBody,
  UpdateProductBody,
  GetProductParams,
  UpdateProductParams,
  DeleteProductParams,
  AdjustStockParams,
  AdjustStockBody,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";
import { serializeProduct } from "../lib/serializers";

const router: IRouter = Router();

router.get("/products", requireAuth, async (req, res) => {
  const parsed = ListProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query" });
    return;
  }
  const { q, lowStock, category } = parsed.data;
  const conds = [] as ReturnType<typeof eq>[];
  if (q && q.trim()) {
    conds.push(ilike(productsTable.name, `%${q.trim()}%`));
  }
  if (lowStock) {
    conds.push(lte(productsTable.stock, productsTable.lowStockThreshold));
  }
  if (category && category.trim()) {
    conds.push(eq(productsTable.category, category.trim()));
  }
  const rows = await db
    .select()
    .from(productsTable)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(productsTable.createdAt));
  res.json(rows.map(serializeProduct));
});

router.get("/products/:id", requireAuth, async (req, res) => {
  const parsed = GetProductParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [row] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, parsed.data.id));
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(serializeProduct(row));
});

router.post("/products", requireAuth, async (req, res) => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const data = parsed.data;
  try {
    const [row] = await db
      .insert(productsTable)
      .values({
        name: data.name,
        sku: data.sku ?? null,
        category: data.category ?? null,
        unit: data.unit ?? null,
        price: String(data.price),
        costPrice: String(data.costPrice),
        stock: data.stock,
        lowStockThreshold: data.lowStockThreshold ?? 5,
      })
      .returning();
    res.json(serializeProduct(row));
  } catch (err) {
    console.error("create product failed", err);
    res.status(500).json({ error: "Internal error" });
  }
});

router.put("/products/:id", requireAuth, async (req, res) => {
  const params = UpdateProductParams.safeParse(req.params);
  const body = UpdateProductBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const data = body.data;
  const [row] = await db
    .update(productsTable)
    .set({
      name: data.name,
      sku: data.sku ?? null,
      category: data.category ?? null,
      unit: data.unit ?? null,
      price: String(data.price),
      costPrice: String(data.costPrice),
      stock: data.stock,
      lowStockThreshold: data.lowStockThreshold ?? 5,
      updatedAt: new Date(),
    })
    .where(eq(productsTable.id, params.data.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(serializeProduct(row));
});

router.delete("/products/:id", requireAuth, async (req, res) => {
  const params = DeleteProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    await db.delete(productsTable).where(eq(productsTable.id, params.data.id));
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "delete product failed");
    res.status(409).json({
      error: "Cannot delete product (likely referenced in transactions)",
    });
  }
});

// CSV export — must come before /:id routes would conflict (but is a sub-path so order matters at router level)
router.get("/products/export/csv", requireAuth, async (_req, res) => {
  const rows = await db
    .select()
    .from(productsTable)
    .orderBy(productsTable.name);

  const lines = [
    "id,name,sku,category,unit,price,costPrice,stock,lowStockThreshold",
    ...rows.map((r) =>
      [
        r.id,
        `"${(r.name ?? "").replace(/"/g, '""')}"`,
        r.sku ?? "",
        r.category ?? "",
        r.unit ?? "",
        r.price,
        r.costPrice,
        r.stock,
        r.lowStockThreshold,
      ].join(","),
    ),
  ];

  res.setHeader("Content-Type", "text/csv");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="products-${new Date().toISOString().slice(0, 10)}.csv"`,
  );
  res.send(lines.join("\n"));
});

// Adjust stock
router.post("/products/:id/adjust-stock", requireAuth, async (req, res) => {
  const params = AdjustStockParams.safeParse(req.params);
  const body = AdjustStockBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const [product] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, params.data.id));

  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  const newStock = Math.max(0, product.stock + body.data.delta);

  const [updated] = await db
    .update(productsTable)
    .set({ stock: newStock, updatedAt: new Date() })
    .where(eq(productsTable.id, params.data.id))
    .returning();

  const [adj] = await db
    .insert(stockAdjustmentsTable)
    .values({
      productId: params.data.id,
      delta: body.data.delta,
      reason: body.data.reason ?? null,
    })
    .returning();

  res.json({
    id: updated.id,
    stock: updated.stock,
    adjustmentId: adj.id,
  });
});

export default router;
// avoid unused warning
void sql;
