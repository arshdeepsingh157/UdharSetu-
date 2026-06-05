import { Router, type IRouter, type Request, type Response } from "express";
import { db, productsTable } from "@workspace/db";
import { serializeProduct } from "../lib/serializers";

const router: IRouter = Router();

// Simple admin HTML page (no auth) for local development
router.get("/admin", (req: Request, res: Response) => {
  res.type("html").send(`
    <!doctype html>
    <html>
      <head><meta charset="utf-8"><title>Admin</title></head>
      <body>
        <h1>Admin (no auth)</h1>
        <form id="create" method="post" action="/api/admin/products">
          <input name="name" placeholder="Name" required />
          <input name="price" placeholder="Price" required />
          <input name="costPrice" placeholder="Cost Price" required />
          <input name="stock" placeholder="Stock" required />
          <button type="submit">Create Product</button>
        </form>
        <h2>Products</h2>
        <div id="list"></div>
        <script>
          async function load(){
            const res = await fetch('/api/admin/products');
            const json = await res.json();
            document.getElementById('list').innerText = JSON.stringify(json, null, 2);
          }
          load();
        </script>
      </body>
    </html>
  `);
});

router.get("/admin/products", async (req: Request, res: Response) => {
  const rows = await db.select().from(productsTable).orderBy(productsTable.id);
  res.json(rows.map(serializeProduct));
});

router.post("/admin/products", expressFormHandler);

async function expressFormHandler(req: Request, res: Response) {
  // Accept urlencoded/form or JSON
  const body = (req.body && Object.keys(req.body).length) ? req.body : {};
  const name = String(body.name || body.name?.toString() || "").trim();
  const price = Number(body.price || 0) || 0;
  const costPrice = Number(body.costPrice || body.cost_price || 0) || 0;
  const stock = Number(body.stock || 0) || 0;
  if (!name) return res.status(400).json({ error: "Missing name" });
  try {
    const [row] = await db.insert(productsTable).values({
      name,
      sku: null,
      category: null,
      unit: null,
      price: String(price),
      costPrice: String(costPrice),
      stock,
      lowStockThreshold: 5,
    }).returning();
    // If called from form, redirect back
    if ((req.headers['content-type'] || '').includes('application/x-www-form-urlencoded')) {
      return res.redirect('/admin');
    }
    res.json(serializeProduct(row));
  } catch (err) {
    console.error('admin create product failed', err);
    res.status(500).json({ error: 'Internal error' });
  }
}

export default router;
