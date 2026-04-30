import { Router, type IRouter } from "express";
import { db, productsTable } from "@workspace/db";
import { and, desc, eq, ilike, lte, sql } from "drizzle-orm";
import {
  ListProductsQueryParams,
  CreateProductBody,
  UpdateProductBody,
  GetProductParams,
  UpdateProductParams,
  DeleteProductParams,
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
  const { q, lowStock } = parsed.data;
  const conds = [] as ReturnType<typeof eq>[];
  if (q && q.trim()) {
    conds.push(ilike(productsTable.name, `%${q.trim()}%`));
  }
  if (lowStock) {
    conds.push(lte(productsTable.stock, productsTable.lowStockThreshold));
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

export default router;
// avoid unused warning
void sql;
