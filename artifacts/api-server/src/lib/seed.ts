import { db, usersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { hashPassword } from "./password";

/**
 * Ensures the `password_hash` column exists on `users`, then upserts
 * the admin account with the credentials from the environment.
 */
export async function seedAdmin(): Promise<void> {
  // Add column if the DB was created before this migration
  await db.execute(
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash varchar`,
  );
  await db.execute(
    sql`ALTER TABLE payments ADD COLUMN IF NOT EXISTS method varchar NOT NULL DEFAULT 'cash'`,
  );
  await db.execute(
    sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS payment_method varchar`,
  );
  await db.execute(
    sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS status varchar NOT NULL DEFAULT 'closed'`,
  );
  await db.execute(
    sql`CREATE TABLE IF NOT EXISTS stock_adjustments (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      delta INTEGER NOT NULL,
      reason VARCHAR(255),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
  );
  await db.execute(
    sql`CREATE TABLE IF NOT EXISTS returns (
      id SERIAL PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      product_name VARCHAR(255) NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price NUMERIC(12,2) NOT NULL,
      line_total NUMERIC(12,2) NOT NULL,
      note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
  );

  const adminEmail = process.env.ADMIN_EMAIL ?? "ramandeep@udharsetu.com";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "Raman@1234";
  const pwHash = await hashPassword(adminPassword);

  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, adminEmail));

  if (existing) {
    await db
      .update(usersTable)
      .set({
        firstName: "Ramandeep",
        lastName: "Singh",
        passwordHash: pwHash,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.email, adminEmail));
    console.log("[seed] Admin user updated");
  } else {
    await db.insert(usersTable).values({
      email: adminEmail,
      firstName: "Ramandeep",
      lastName: "Singh",
      passwordHash: pwHash,
    });
    console.log("[seed] Admin user created");
  }
}
