import { Router } from "express";
import { db, sessionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/_debug/session/:sid", async (req, res) => {
  const sid = req.params.sid;
  try {
    const [row] = await db.select().from(sessionsTable).where(eq(sessionsTable.sid, sid));
    res.json({ found: !!row, row: row ?? null });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// Development helper: clear all sessions. Only enabled in non-production.
router.post("/_debug/clear-sessions", async (req, res) => {
  if (process.env.NODE_ENV === "production") {
    res.status(403).json({ error: "Not allowed in production" });
    return;
  }

  try {
    await db.delete(sessionsTable).execute();
    res.json({ cleared: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
