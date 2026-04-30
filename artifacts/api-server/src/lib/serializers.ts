import type {
  Product,
  Customer,
  DbTransaction,
  DbTransactionItem,
  DbPayment,
} from "@workspace/db";

export function num(v: string | number | null | undefined): number {
  if (v == null) return 0;
  return typeof v === "number" ? v : Number(v);
}

export function serializeProduct(p: Product) {
  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    category: p.category,
    unit: p.unit,
    price: num(p.price),
    costPrice: num(p.costPrice),
    stock: p.stock,
    lowStockThreshold: p.lowStockThreshold,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export function serializeCustomer(c: Customer) {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    notes: c.notes,
    totalCredit: num(c.totalCredit),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

export function serializeTransaction(
  t: DbTransaction,
  opts: { customerName?: string | null; itemsCount?: number } = {},
) {
  return {
    id: t.id,
    customerId: t.customerId,
    customerName: opts.customerName ?? null,
    type: t.type as "cash" | "credit",
    subtotal: num(t.subtotal),
    discount: num(t.discount),
    totalAmount: num(t.totalAmount),
    itemsCount: opts.itemsCount ?? 0,
    createdAt: t.createdAt.toISOString(),
  };
}

export function serializeTransactionItem(i: DbTransactionItem) {
  return {
    id: i.id,
    productId: i.productId,
    productName: i.productName,
    quantity: i.quantity,
    unitPrice: num(i.unitPrice),
    lineTotal: num(i.lineTotal),
  };
}

export function serializePayment(p: DbPayment) {
  return {
    id: p.id,
    customerId: p.customerId,
    amount: num(p.amount),
    note: p.note,
    createdAt: p.createdAt.toISOString(),
  };
}
